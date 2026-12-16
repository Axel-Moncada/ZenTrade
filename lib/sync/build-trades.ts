/**
 * Arma trades a partir de ejecuciones. Un trade = un ciclo flat → abierta → flat en el mismo contrato.
 * Módulo puro: no lee ni escribe en la base.
 */

export interface Fill {
  id: number;
  executionId: string;
  /** Contrato completo ("MNQ 03-27"): dos vencimientos son dos posiciones distintas */
  contract: string;
  rootSymbol: string;
  side: "buy" | "sell";
  quantity: number;
  /** Contratos ya usados en un trade anterior */
  allocated: number;
  price: number;
  commission: number;
  pointValue: number;
  executedAt: string;
  /** Posición de la cuenta después de esta ejecución (+ long, − short), si la plataforma la informa */
  positionAfter: number | null;
}

export interface FillUse {
  id: number;
  from: number;
  qty: number;
}

export interface BuiltTrade {
  rootSymbol: string;
  side: "long" | "short";
  /** Tamaño máximo de la posición durante el ciclo */
  contracts: number;
  entryPrice: number;
  exitPrice: number;
  commission: number;
  /** Neto de comisiones */
  result: number;
  entryAt: string;
  exitAt: string;
  externalRef: string[];
  fills: FillUse[];
}

export interface SkippedFills {
  skip: "opened_before_sync" | "missing_executions";
  fills: FillUse[];
}

export type BuildItem = BuiltTrade | SkippedFills;

interface Leg extends FillUse {
  fill: Fill;
}

function round(n: number, decimals: number): number {
  const f = 10 ** decimals;
  return (Math.sign(n) * Math.round(Math.abs(n) * f + 1e-7)) / f || 0;
}

const toUse = ({ id, from, qty }: Leg): FillUse => ({ id, from, qty });

function closeCycle(legs: Leg[], peak: number): BuiltTrade {
  const first = legs[0].fill;
  let entryQty = 0;
  let entryValue = 0;
  let exitQty = 0;
  let exitValue = 0;
  let commission = 0;
  for (const { fill, qty } of legs) {
    if (fill.side === first.side) {
      entryQty += qty;
      entryValue += qty * fill.price;
    } else {
      exitQty += qty;
      exitValue += qty * fill.price;
    }
    commission += (fill.commission * qty) / fill.quantity;
  }
  const isLong = first.side === "buy";
  const gross = (isLong ? exitValue - entryValue : entryValue - exitValue) * first.pointValue;
  return {
    rootSymbol: first.rootSymbol,
    side: isLong ? "long" : "short",
    contracts: peak,
    entryPrice: round(entryValue / entryQty, 6),
    exitPrice: round(exitValue / exitQty, 6),
    commission: round(commission, 2),
    result: round(gross - commission, 2),
    entryAt: first.executedAt,
    exitAt: legs[legs.length - 1].fill.executedAt,
    externalRef: legs.map((l) => l.fill.executionId),
    fills: legs.map(toUse),
  };
}

function buildContract(fills: Fill[]): BuildItem[] {
  const items: BuildItem[] = [];
  let legs: Leg[] = [];
  let position = 0;
  let peak = 0;

  for (const fill of fills) {
    const sign = fill.side === "buy" ? 1 : -1;
    let from = fill.allocated;
    let left = fill.quantity - fill.allocated;
    const take = (qty: number): Leg => {
      const leg: Leg = { fill, id: fill.id, from, qty };
      from += qty;
      left -= qty;
      return leg;
    };

    // Si la ejecución ya se usó en parte (reversal), su resto abre desde flat: no hay nada que comprobar
    if (fill.positionAfter !== null && fill.allocated === 0) {
      const before = fill.positionAfter - sign * fill.quantity;
      if (before !== position) {
        // Faltan ejecuciones: el ciclo abierto no se puede calcular bien, así que no se inventa un trade
        if (legs.length > 0) items.push({ skip: "missing_executions", fills: legs.map(toUse) });
        legs = [];
        position = 0;
        peak = 0;
        if (before !== 0) {
          // Mueve una posición que no vimos abrir; solo sirve la parte que la da vuelta
          const closesIt = Math.sign(before) !== sign;
          items.push({
            skip: "opened_before_sync",
            fills: [toUse(take(closesIt ? Math.min(left, Math.abs(before)) : left))],
          });
        }
      }
    }

    while (left > 0) {
      const closing = position !== 0 && Math.sign(position) !== sign;
      const qty = closing ? Math.min(left, Math.abs(position)) : left;
      legs.push(take(qty));
      position += sign * qty;
      peak = Math.max(peak, Math.abs(position));
      if (position === 0) {
        items.push(closeCycle(legs, peak));
        legs = [];
        peak = 0;
      }
    }
  }
  return items; // lo que quede en `legs` es una posición abierta: espera su cierre
}

/** Recibe las ejecuciones pendientes de UNA cuenta externa. */
export function buildTrades(fills: Fill[]): BuildItem[] {
  const ordered = [...fills].sort((a, b) => Date.parse(a.executedAt) - Date.parse(b.executedAt) || a.id - b.id);
  const byContract = new Map<string, Fill[]>();
  for (const fill of ordered) {
    const group = byContract.get(fill.contract);
    if (group) group.push(fill);
    else byContract.set(fill.contract, [fill]);
  }
  return [...byContract.values()].flatMap(buildContract);
}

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
  /** Cuándo la recibió el servidor */
  receivedAt?: string;
}

/**
 * Si parece que falta una ejecución, puede que solo venga en la siguiente petición. Se espera este
 * tiempo antes de descartar el ciclo, porque descartarlo es definitivo.
 */
export const GAP_GRACE_MS = 60_000;

export interface BuildResult {
  items: BuildItem[];
  /** true = hay un hueco reciente: volver a intentarlo después de GAP_GRACE_MS */
  waiting: boolean;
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

const signOf = (fill: Fill): 1 | -1 => (fill.side === "buy" ? 1 : -1);

/**
 * Ordena ejecuciones del mismo instante. NinjaTrader las entrega en cualquier orden, pero cada una
 * lleva de una posición a otra (antes → después): el orden real es el recorrido que las usa todas
 * (camino euleriano, algoritmo de Hierholzer). null = no hay un recorrido que las una.
 */
function chainFrom(start: number, group: Fill[]): Fill[] | null {
  const leaving = new Map<number, Fill[]>();
  for (const fill of [...group].reverse()) {
    if (fill.positionAfter === null) return null;
    const before = fill.positionAfter - signOf(fill) * (fill.quantity - fill.allocated);
    leaving.set(before, [...(leaving.get(before) ?? []), fill]);
  }
  const stack: { at: number; via: Fill | null }[] = [{ at: start, via: null }];
  const path: Fill[] = [];
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const next = leaving.get(top.at)?.pop();
    if (next) {
      stack.push({ at: next.positionAfter ?? 0, via: next });
    } else {
      stack.pop();
      if (top.via) path.push(top.via);
    }
  }
  path.reverse();
  let at = start;
  for (const fill of path) {
    if ((fill.positionAfter ?? 0) - signOf(fill) * (fill.quantity - fill.allocated) !== at) return null;
    at = fill.positionAfter ?? 0;
  }
  return path.length === group.length ? path : null;
}

function orderFills(fills: Fill[]): Fill[] {
  const ordered: Fill[] = [];
  const sorted = fills
    .map((fill) => ({ fill, at: Date.parse(fill.executedAt) }))
    .sort((a, b) => a.at - b.at || a.fill.id - b.fill.id);
  let position = 0;
  for (let i = 0; i < sorted.length; ) {
    let end = i + 1;
    while (end < sorted.length && sorted[end].at === sorted[i].at) end++;
    const group = sorted.slice(i, end).map((s) => s.fill);
    let chained = group;
    if (group.length > 1) {
      // Si antes del grupo hay un hueco, la posición conocida no sirve: se prueba desde las demás
      const starts = [position, ...group.map((f) => (f.positionAfter ?? 0) - signOf(f) * (f.quantity - f.allocated))];
      for (const start of new Set(starts)) {
        const path = chainFrom(start, group);
        if (path) {
          chained = path;
          break;
        }
      }
    }
    ordered.push(...chained);
    for (const f of chained) position = f.positionAfter ?? position + signOf(f) * (f.quantity - f.allocated);
    i = end;
  }
  return ordered;
}

function buildContract(fills: Fill[], now: number): BuildResult {
  const items: BuildItem[] = [];
  let legs: Leg[] = [];
  let position = 0;
  let peak = 0;

  for (const fill of fills) {
    const sign = signOf(fill);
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
        if (fill.receivedAt && now - Date.parse(fill.receivedAt) < GAP_GRACE_MS) return { items, waiting: true };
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
  return { items, waiting: false }; // lo que quede en `legs` es una posición abierta: espera su cierre
}

/** Recibe las ejecuciones pendientes de UNA cuenta externa. */
export function buildTrades(fills: Fill[], now: number = Date.now()): BuildResult {
  const byContract = new Map<string, Fill[]>();
  for (const fill of fills) {
    const group = byContract.get(fill.contract);
    if (group) group.push(fill);
    else byContract.set(fill.contract, [fill]);
  }
  const results = [...byContract.values()].map((group) => buildContract(orderFills(group), now));
  return { items: results.flatMap((r) => r.items), waiting: results.some((r) => r.waiting) };
}

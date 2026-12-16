import { describe, expect, it } from "vitest";
import { buildTrades, type BuiltTrade, type Fill, type SkippedFills } from "@/lib/sync/build-trades";
import { getSyncAccess, guessFirm, parseRootSymbol, splitSyncedUpdate, syncSource } from "@/lib/sync/rules";

let nextId = 1;
const MNQ = { contract: "MNQ 03-27", rootSymbol: "MNQ", pointValue: 2 };
const ES = { contract: "ES 03-27", rootSymbol: "ES", pointValue: 50 };

function fill(side: "buy" | "sell", quantity: number, price: number, extra: Partial<Fill> = {}): Fill {
  const id = nextId++;
  return {
    ...MNQ,
    id,
    executionId: `x${id}`,
    side,
    quantity,
    price,
    allocated: 0,
    commission: 0.5 * quantity,
    executedAt: new Date(Date.UTC(2026, 11, 16, 15, 0, id)).toISOString(),
    positionAfter: null,
    ...extra,
  };
}
const trades = (fills: Fill[]) => buildTrades(fills).items.filter((i): i is BuiltTrade => !("skip" in i));
const skips = (fills: Fill[]) => buildTrades(fills).items.filter((i): i is SkippedFills => "skip" in i);

describe("Armado de trades", () => {
  it("un long simple, neto de comisiones", () => {
    const [t] = trades([fill("buy", 1, 21000), fill("sell", 1, 21010)]);
    expect(t).toMatchObject({ side: "long", contracts: 1, entryPrice: 21000, exitPrice: 21010, commission: 1, result: 19 });
  });

  it("un short gana cuando baja", () => {
    const [t] = trades([fill("sell", 2, 6000, ES), fill("buy", 2, 5998, ES)]);
    expect(t).toMatchObject({ side: "short", contracts: 2, result: 198 }); // 2 pts × $50 × 2 − $2
  });

  it("entradas y salidas parciales son un solo trade con precio promedio y tamaño máximo", () => {
    const built = trades([fill("buy", 1, 100), fill("buy", 2, 103), fill("sell", 1, 110), fill("buy", 1, 104), fill("sell", 3, 106)]);
    expect(built).toHaveLength(1);
    // Compra 1@100 + 2@103 + 1@104 = 410; vende 1@110 + 3@106 = 428; 18 pts × $2 − $4
    expect(built[0]).toMatchObject({ contracts: 3, entryPrice: 102.5, exitPrice: 107, result: 32 });
    expect(built[0].externalRef).toHaveLength(5);
  });

  it("un reversal cierra un trade y abre otro; la comisión se reparte", () => {
    const f = [fill("buy", 2, 100), fill("sell", 3, 110), fill("buy", 1, 105)];
    const [a, b] = trades(f);
    expect(a).toMatchObject({ side: "long", contracts: 2, commission: 2, result: 38 });
    expect(b).toMatchObject({ side: "short", contracts: 1, commission: 1, result: 9 });
    expect(a.fills[1]).toEqual({ id: f[1].id, from: 0, qty: 2 });
    expect(b.fills[0]).toEqual({ id: f[1].id, from: 2, qty: 1 });
  });

  it("el resto de un reversal ya guardado abre el siguiente trade", () => {
    const rest = fill("sell", 3, 110, { allocated: 2, positionAfter: -1 });
    const [t] = trades([rest, fill("buy", 1, 105, { positionAfter: 0 })]);
    expect(t).toMatchObject({ side: "short", contracts: 1, result: 9 });
  });

  it("una posición abierta no genera trade todavía", () => {
    expect(buildTrades([fill("buy", 2, 100), fill("sell", 1, 101)])).toEqual({ items: [], waiting: false });
  });

  it("no mezcla instrumentos ni vencimientos", () => {
    const next = { contract: "MNQ 06-27" };
    const built = trades([
      fill("buy", 1, 100), fill("buy", 1, 6000, ES), fill("buy", 1, 200, next),
      fill("sell", 1, 101), fill("sell", 1, 6001, ES), fill("sell", 1, 203, next),
    ]);
    expect(built.map((t) => t.result)).toEqual([1, 49, 5]);
  });

  it("ordena por hora aunque lleguen desordenadas, y por llegada si empatan", () => {
    const a = fill("buy", 1, 100);
    const b = fill("sell", 1, 105);
    expect(trades([b, a])[0].side).toBe("long");
    expect(trades([a, { ...b, executedAt: a.executedAt }])[0].side).toBe("long");
  });

  it("sin posición previa conocida, el cierre de una posición vieja no se registra como trade", () => {
    const f = [
      fill("sell", 1, 100, { positionAfter: 1 }),
      fill("sell", 1, 101, { positionAfter: 0 }),
      fill("buy", 1, 100, { positionAfter: 1 }),
      fill("sell", 1, 110, { positionAfter: 0 }),
    ];
    expect(trades(f).map((t) => t.result)).toEqual([19]);
    expect(skips(f).map((s) => s.skip)).toEqual(["opened_before_sync", "opened_before_sync"]);
  });

  it("si da vuelta una posición vieja, solo cuenta la parte nueva", () => {
    const [t] = trades([fill("sell", 3, 110, { positionAfter: -1 }), fill("buy", 1, 105, { positionAfter: 0 })]);
    expect(t).toMatchObject({ side: "short", contracts: 1, result: 9 });
  });

  it("si faltan ejecuciones se recupera en la siguiente posición flat", () => {
    const f = [
      fill("buy", 1, 100, { positionAfter: 1 }),
      // (falta el cierre)
      fill("sell", 1, 200, { positionAfter: -1 }),
      fill("buy", 1, 190, { positionAfter: 0 }),
    ];
    expect(trades(f)).toHaveLength(1);
    expect(trades(f)[0]).toMatchObject({ side: "short", result: 19 });
    expect(skips(f)[0].skip).toBe("missing_executions");
  });

  it("ordena por posición las ejecuciones del mismo instante, lleguen como lleguen", () => {
    const at = "2026-12-16T15:30:00.000Z";
    const same = (side: "buy" | "sell", qty: number, price: number, positionAfter: number) =>
      fill(side, qty, price, { positionAfter, executedAt: at });
    const open = [same("sell", 1, 100, -1), same("sell", 1, 100, -2), same("sell", 2, 99, -4)];
    const close = [same("buy", 1, 90, -3), same("buy", 2, 91, -1), same("buy", 1, 92, 0)].map((f) => ({
      ...f,
      executedAt: "2026-12-16T15:40:00.000Z",
    }));
    const reversed = [...open, ...close].reverse().map((f, id) => ({ ...f, id }));
    expect(skips(reversed)).toEqual([]);
    expect(trades(reversed)).toMatchObject([{ side: "short", contracts: 4, result: 64 }]); // 34 pts × $2 − $4
  });

  it("varios ciclos en el mismo instante usan todas las ejecuciones", () => {
    const at = { executedAt: "2026-12-16T15:30:00.000Z" };
    const f = [
      fill("sell", 1, 101, { ...at, positionAfter: 0 }),
      fill("buy", 1, 102, { ...at, positionAfter: 0 }),
      fill("buy", 1, 100, { ...at, positionAfter: 1 }),
      fill("sell", 1, 103, { ...at, positionAfter: -1 }),
    ];
    expect(skips(f)).toEqual([]);
    expect(trades(f).map((t) => t.side).sort()).toEqual(["long", "short"]);
  });

  it("ante un hueco recién recibido espera; pasado un minuto, lo descarta", () => {
    const receivedAt = "2026-12-16T15:30:00.000Z";
    const f = [fill("buy", 1, 100, { positionAfter: 1, receivedAt }), fill("sell", 1, 120, { positionAfter: 1, receivedAt })];
    const now = Date.parse(receivedAt);
    expect(buildTrades(f, now + 5_000)).toEqual({ items: [], waiting: true });
    expect(buildTrades(f, now + 61_000).items[0]).toMatchObject({ skip: "missing_executions" });
    const late = fill("buy", 1, 110, { positionAfter: 2, receivedAt, executedAt: new Date(Date.parse(f[0].executedAt) + 1).toISOString() });
    expect(buildTrades([...f, late, fill("sell", 1, 120, { positionAfter: 0, receivedAt })], now).items).toHaveLength(1);
  });
});

describe("Reglas del auto-sync", () => {
  const start = "2026-12-16T15:00:00Z";
  const day = (n: number) => Date.parse(start) + n * 86_400_000;

  it("Free y Starter: 14 días y 1 cuenta; Professional y ZenMode sin límite de tiempo", () => {
    for (const plan of ["free", "starter"] as const) {
      expect(getSyncAccess(plan, null, day(99))).toMatchObject({ allowed: true, accountLimit: 1 });
      expect(getSyncAccess(plan, start, day(13.9)).allowed).toBe(true);
      expect(getSyncAccess(plan, start, day(14)).allowed).toBe(false);
    }
    expect(getSyncAccess("pro", start, day(400))).toEqual({ allowed: true, accountLimit: 3, trialEndsAt: null });
    expect(getSyncAccess("zenmode", start, day(400))).toEqual({ allowed: true, accountLimit: null, trialEndsAt: null });
  });

  it("reconoce la plataforma de origen y la firma", () => {
    expect(syncSource("manual")).toBeNull();
    expect(syncSource("ninjatrader")?.short).toBe("NT8");
    expect(guessFirm("PA-APEX-12345-01")).toBe("Apex Trader Funding");
    expect(guessFirm("Sim101")).toBeNull();
  });

  it("saca el símbolo raíz", () => {
    expect(parseRootSymbol("ninjatrader", "MNQ 03-27")).toBe("MNQ");
    expect(parseRootSymbol("ninjatrader", "mgc APR27")).toBe("MGC");
    expect(parseRootSymbol("ninjatrader", "6E 03-27")).toBe("6E");
    expect(parseRootSymbol("ninjatrader", "EURUSD")).toBe("EURUSD");
    expect(parseRootSymbol("ninjatrader", "^^")).toBe("");
  });

  it("en un trade sincronizado solo se editan los datos propios", () => {
    const current = { result: "19", contracts: 1, side: "long", entry_time: "09:47", exit_time: null, trade_date: "2026-12-16" };
    const same = splitSyncedUpdate(current, { result: 19, contracts: 1, entry_time: "09:47", notes: "ok" });
    expect(same).toEqual({ changed: [], editable: { notes: "ok" } });
    expect(splitSyncedUpdate(current, { result: 500, side: "short" }).changed).toEqual(["side", "result"]);
    expect(splitSyncedUpdate(current, { exit_time: "10:00" }).changed).toEqual(["exit_time"]);
  });
});

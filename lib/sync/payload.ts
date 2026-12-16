import { z } from "zod";
import { MAX_EXECUTIONS_PER_REQUEST, parseRootSymbol } from "@/lib/sync/rules";

const text = (max: number) => z.string().trim().min(1).max(max);

const executionSchema = z.object({
  executionId: text(120),
  orderId: z.string().trim().max(120).nullish(),
  account: text(100),
  connection: z.string().trim().max(100).nullish(),
  isSim: z.boolean().default(false),
  instrument: text(60),
  side: z.enum(["buy", "sell"]),
  quantity: z.number().int().positive().max(100_000),
  price: z.number().finite(), // puede ser negativo (CL en 2020)
  /** Comisión + fees de esta ejecución, en positivo */
  commission: z.number().finite().default(0),
  /** Dólares por punto y tamaño del tick según la plataforma */
  pointValue: z.number().finite().positive(),
  tickSize: z.number().finite().positive(),
  /** Posición después de la ejecución: + long, − short, 0 flat. La calcula el Add-On (no es Execution.Position) */
  positionAfter: z.number().int().min(-1_000_000).max(1_000_000).nullish(),
  executedAt: z.string().datetime({ offset: true, message: "executedAt must be an ISO 8601 date with a time zone" }),
});

export const syncPayloadSchema = z
  .object({
    source: z.enum(["ninjatrader"]),
    clientVersion: text(30),
    executions: z.array(executionSchema).min(1),
  })
  .superRefine((body, ctx) => {
    body.executions.forEach((e, i) => {
      if (!parseRootSymbol(body.source, e.instrument)) {
        ctx.addIssue({ code: "custom", path: ["executions", i, "instrument"], message: "Unknown instrument" });
      }
    });
  });

export type SyncPayload = z.infer<typeof syncPayloadSchema>;

/** Antes de validar cada fila: un lote demasiado largo es 413, no 422. */
export function isOversizedBatch(body: unknown): boolean {
  if (typeof body !== "object" || body === null || !("executions" in body)) return false;
  return Array.isArray(body.executions) && body.executions.length > MAX_EXECUTIONS_PER_REQUEST;
}

/** Filas para ingest_broker_executions (supabase/033). */
export function toExecutionRows(payload: SyncPayload) {
  return payload.executions.map((e) => ({
    external_account: e.account,
    connection_name: e.connection || null,
    is_sim: e.isSim,
    execution_id: e.executionId,
    order_id: e.orderId || null,
    instrument_raw: e.instrument,
    root_symbol: parseRootSymbol(payload.source, e.instrument),
    side: e.side,
    quantity: e.quantity,
    price: e.price,
    commission: e.commission,
    point_value: e.pointValue,
    tick_size: e.tickSize,
    position_after: e.positionAfter ?? null,
    executed_at: e.executedAt,
    raw: { ...e, clientVersion: payload.clientVersion },
  }));
}

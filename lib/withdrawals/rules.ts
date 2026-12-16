import { z } from "zod";

/**
 * Tope para registrar un retiro: la ganancia de la cuenta. El retiro lo aprueba la firma;
 * ZenTrade solo lo anota, así que aquí no van reglas de la firma (consistencia, buffer).
 */
export function maxWithdrawal(account: { initial_balance: number; current_balance: number }): number {
  const cents = Math.round((Number(account.current_balance) - Number(account.initial_balance)) * 100);
  return Math.max(0, cents / 100);
}

export const createWithdrawalSchema = z.object({
  account_id: z.string().uuid("Invalid account ID"),
  amount: z.number().finite().positive("Amount must be greater than 0"),
  withdrawal_date: z.string().date("Date must use the YYYY-MM-DD format"),
  notes: z.string().max(2000, "Notes can't be longer than 2000 characters").nullish(),
});

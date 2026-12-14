import { Decimal } from "decimal.js";

/** Money is decimal, never binary floating point. Amounts are decimal strings. */
export function money(amount: string | number): string {
  return new Decimal(amount).toFixed(2);
}

export function addMoney(left: string, right: string): string {
  return new Decimal(left).plus(right).toFixed(2);
}

/** Rounds to cents, avoiding floating-point drift (1.005 → 1.01). */
export const roundMoney = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** "LKR 3,500" or "LKR 3,500.50". */
export function formatLKR(amount: number): string {
  const whole = Number.isInteger(roundMoney(amount));
  return `LKR ${amount.toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Sri Lankan phone numbers, normalised to E.164: +94 followed by 9 digits.
 * Accepts the usual ways people type them: 0771234567, 077 123 4567, 771234567,
 * 94771234567, +94 77 123 4567, 0094771234567, with spaces, dashes, dots or brackets.
 */
export function normalisePhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith('94') && digits.length === 11) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 10) digits = digits.slice(1);

  // National significant number: 9 digits, first digit 1–9 (7x mobiles, 11 Colombo, 81 Kandy …).
  return /^[1-9]\d{8}$/.test(digits) ? `+94${digits}` : null;
}

/** +94771234567 → "+94 77 123 4567" for display. */
export function formatPhone(e164: string): string {
  const m = /^\+94(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+94 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** Digits only, for wa.me links: +94771234567 → 94771234567. */
export const waNumber = (e164: string): string => e164.replace(/\D/g, '');

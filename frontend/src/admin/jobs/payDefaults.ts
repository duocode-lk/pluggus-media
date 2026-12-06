import type { PayBasis } from '../../shared/constants';

export interface PayDefaults {
  PER_DAY: number;
  PER_HOUR: number;
  PER_MONTH: number;
  clientMarkupPercent: number;
}

/**
 * The default pay rate for a basis (from Settings) and a client rate with the usual markup,
 * rounded to the nearest LKR 50. Fixed-price jobs have no default.
 */
export function defaultRates(
  d: PayDefaults | undefined,
  basis: PayBasis,
): { pay: number; client: number } | null {
  if (!d || basis === 'FIXED') return null;
  const pay = d[basis];
  if (!pay) return null;
  return { pay, client: Math.round((pay * (1 + d.clientMarkupPercent / 100)) / 50) * 50 };
}

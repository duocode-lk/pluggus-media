/** "★★★★☆" for a 1–5 rating, "—" when not rated. */
export const stars = (n: number | null) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '—');

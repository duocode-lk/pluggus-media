/** Small deterministic random generator, so every seed run produces the same people and patterns. */
export function createRandom(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => {
    const item = items[Math.floor(next() * items.length)];
    if (item === undefined) throw new Error('pick() from an empty list');
    return item;
  };
  const chance = (p: number) => next() < p;
  /** Picks a key by weight: { PRESENT: 80, LATE: 8 } */
  const weighted = <K extends string>(weights: Record<K, number>): K => {
    const entries = Object.entries(weights) as [K, number][];
    let r = next() * entries.reduce((sum, [, w]) => sum + w, 0);
    let last: K | undefined;
    for (const [k, w] of entries) {
      last = k;
      r -= w;
      if (r < 0) return k;
    }
    if (last === undefined) throw new Error('weighted() needs at least one entry');
    return last;
  };
  const shuffle = <T>(items: readonly T[]): T[] => {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  };
  const subset = <T>(items: readonly T[], p: number): T[] => items.filter(() => next() < p);
  return { next, int, pick, chance, weighted, shuffle, subset };
}

export type Random = ReturnType<typeof createRandom>;

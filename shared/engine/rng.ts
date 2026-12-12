export interface Rng {
  /** Returns a float in [0, 1). */
  next(): number;
  /** Returns an integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
  /** Returns a new shuffled copy of the array. */
  shuffle<T>(items: readonly T[]): T[];
  /** Picks one random item from a non-empty array. */
  pick<T>(items: readonly T[]): T;
}

/**
 * Deterministic Mulberry32 PRNG for reproducible tests and bot simulations.
 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return buildRng(next);
}

interface WebCryptoLike {
  getRandomValues?: (arr: Uint32Array) => Uint32Array;
}

export function createCryptoRng(): Rng {
  const next = (): number => {
    const webCrypto = (globalThis as { crypto?: WebCryptoLike }).crypto;
    if (webCrypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      webCrypto.getRandomValues(arr);
      return arr[0] / 4294967296;
    }
    return Math.random();
  };
  return buildRng(next);
}

function buildRng(next: () => number): Rng {
  const int = (maxExclusive: number): number => {
    if (maxExclusive <= 0) {
      throw new Error(`maxExclusive must be > 0, got ${maxExclusive}`);
    }
    return Math.floor(next() * maxExclusive);
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    return items[int(items.length)];
  };

  return { next, int, shuffle, pick };
}

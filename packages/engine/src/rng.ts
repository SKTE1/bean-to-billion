/**
 * Deterministic xoshiro128** PRNG with named substreams, so adding a new
 * system never shifts the random sequence of existing systems.
 */
export type RngState = [number, number, number, number];

const rotl = (x: number, k: number) => (x << k) | (x >>> (32 - k));

function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
}

function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function seedState(seed: number, stream = "main"): RngState {
  const sm = splitmix32((seed ^ hashString(stream)) >>> 0);
  const st: RngState = [sm(), sm(), sm(), sm()];
  if (st.every((v) => v === 0)) st[0] = 1;
  return st;
}

export class Rng {
  private s: RngState;
  constructor(state: RngState) {
    this.s = [...state] as RngState;
  }
  static fromSeed(seed: number, stream = "main") {
    return new Rng(seedState(seed, stream));
  }
  get state(): RngState {
    return [...this.s] as RngState;
  }
  nextU32(): number {
    const s = this.s;
    const result = Math.imul(rotl(Math.imul(s[1], 5), 7), 9) >>> 0;
    const t = s[1] << 9;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl(s[3], 11);
    return result;
  }
  /** Float in [0, 1). */
  next(): number {
    return this.nextU32() / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  int(min: number, maxInclusive: number): number {
    return min + Math.floor(this.next() * (maxInclusive - min + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  /** Approximately normal via sum of uniforms (Irwin–Hall, n=6). */
  normal(mean = 0, sd = 1): number {
    let sum = 0;
    for (let i = 0; i < 6; i++) sum += this.next();
    return mean + (sum - 3) * sd * Math.SQRT2;
  }
  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) throw new Error("pick from empty array");
    return arr[Math.floor(this.next() * arr.length)] as T;
  }
}

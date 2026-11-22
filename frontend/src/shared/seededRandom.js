/**
 * Mulberry32 32-bit seeded pseudo-random number generator.
 * Produces deterministic sequences given an initial 32-bit integer seed.
 */
export function createSeededRandom(seed = 1337) {
  let s = Math.floor(Math.abs(seed)) || 1337;

  return function next() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededChoice(array, rng) {
  if (!array || !array.length) return null;
  const rand = rng ? rng() : Math.random();
  return array[Math.floor(rand * array.length)];
}

export function seededInt(min, max, rng) {
  const rand = rng ? rng() : Math.random();
  return Math.floor(rand * (max - min + 1)) + min;
}

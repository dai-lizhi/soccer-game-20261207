// Harbor Lights Soccer — a tiny seeded random generator (mulberry32) so the
// staged screenshot scenes always render the same frame for the same seed.

export function createSeededRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from a seeded generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of `list` from a seeded generator. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

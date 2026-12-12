// Deterministic random numbers, so every garden can be replayed,
// shared by seed, and staged exactly for screenshots.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRandom(seed) {
  let state = (typeof seed === "string" ? hashSeed(seed) : seed >>> 0) || 1;
  function nextFloat() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  return {
    float: nextFloat,
    range(min, max) {
      return min + nextFloat() * (max - min);
    },
    int(min, maxInclusive) {
      return min + Math.floor(nextFloat() * (maxInclusive - min + 1));
    },
    chance(probability) {
      return nextFloat() < probability;
    },
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    // Weighted choice for scatter placement: entries are
    // [value, weight] pairs, heavier entries land more often.
    pickWeighted(pairs) {
      const total = pairs.reduce((sum, pair) => sum + pair[1], 0);
      let roll = nextFloat() * total;
      for (const [value, weight] of pairs) {
        roll -= weight;
        if (roll <= 0) return value;
      }
      return pairs[pairs.length - 1][0];
    },
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    },
  };
}

// A stable 0..1 value per tile, used for hedge and stone variation
// that never flickers between frames.
export function tileHash(x, y, salt) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 7, 974711);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

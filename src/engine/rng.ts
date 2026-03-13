export interface RandomResult {
  value: number;
  state: number;
}

const normalizeSeed = (seed: number) => {
  const normalized = seed >>> 0;
  return normalized === 0 ? 0x9e3779b9 : normalized;
};

export const hashSeed = (seedText: string) => {
  let hash = 2166136261;
  for (let index = 0; index < seedText.length; index += 1) {
    hash ^= seedText.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return normalizeSeed(hash);
};

export const nextRandom = (state: number): RandomResult => {
  let nextState = normalizeSeed(state);
  nextState ^= nextState << 13;
  nextState ^= nextState >>> 17;
  nextState ^= nextState << 5;
  nextState = normalizeSeed(nextState);
  return {
    state: nextState,
    value: nextState / 0xffffffff,
  };
};

export const pickWeighted = <T extends { weight: number }>(
  items: T[],
  state: number,
): { item: T; state: number } => {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const roll = nextRandom(state);
  let target = roll.value * total;

  for (const item of items) {
    target -= item.weight;
    if (target <= 0) {
      return { item, state: roll.state };
    }
  }

  return { item: items[items.length - 1], state: roll.state };
};

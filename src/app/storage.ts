import { createInitialState } from '../engine/initialState';
import { deserializeState, serializeState } from '../engine/reducer';
import type { GameState } from '../engine/types';

const STORAGE_KEY = 'dark-forest-crisis-command-save';

export const loadState = (): GameState => {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createInitialState('DFCC-MVP');
  }
  try {
    return deserializeState(raw);
  } catch {
    return createInitialState('DFCC-MVP');
  }
};

export const saveState = (state: GameState) => {
  window.localStorage.setItem(STORAGE_KEY, serializeState(state));
};

export const clearState = () => {
  window.localStorage.removeItem(STORAGE_KEY);
};

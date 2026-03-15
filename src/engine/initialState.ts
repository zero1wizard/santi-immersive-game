import { characters } from '../data/characters';
import { events } from '../data/events';
import { hashSeed, pickWeighted } from './rng';
import { matchesConditions } from './helpers';
import type { GameState } from './types';

const initialCharacters = Object.fromEntries(
  characters.map((character) => [
    character.id,
    { influence: 50, trust: 55, revealed: false },
  ]),
);

export const createInitialState = (seedText: string): GameState => {
  const seed = hashSeed(seedText);
  const candidates = events.filter((event) => matchesConditions({
    seed,
    rngState: seed,
    turn: 1,
    maxTurns: 18,
    month: 3,
    year: 2087,
    status: 'running',
    endingId: null,
    endingSummary: '',
    activeView: 'dashboard',
    resources: {
      energy: 58,
      compute: 52,
      publicTrust: 61,
      industrialCapacity: 46,
      deterrence: 34,
      exposureRisk: 16,
    },
    threat: 42,
    activeEventId: '',
    selectedChoiceId: '',
    selectedOperationId: null,
    operationCooldowns: {},
    research: { activeId: null, progress: 0, completed: [], blocked: [] },
    characters: initialCharacters,
    flags: {},
    timeline: [],
    decisionHistory: [],
    pendingEffects: [],
    lastEventIds: [],
  }, event.conditions));
  const opening = pickWeighted(candidates, seed);

  return {
    seed,
    rngState: opening.state,
    turn: 1,
    maxTurns: 18,
    month: 3,
    year: 2087,
    status: 'running',
    endingId: null,
    endingSummary: '',
    activeView: 'dashboard',
    resources: {
      energy: 58,
      compute: 52,
      publicTrust: 61,
      industrialCapacity: 46,
      deterrence: 34,
      exposureRisk: 16,
    },
    threat: 42,
    activeEventId: opening.item.id,
    selectedChoiceId: opening.item.choices[0].id,
    selectedOperationId: null,
    operationCooldowns: {},
    research: {
      activeId: null,
      progress: 0,
      completed: [],
      blocked: [],
    },
    characters: initialCharacters,
    flags: {},
    timeline: [],
    decisionHistory: [],
    pendingEffects: [],
    lastEventIds: [opening.item.id],
  };
};

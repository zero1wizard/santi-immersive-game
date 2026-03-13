import { characters } from '../data/characters';
import { events } from '../data/events';
import { operations } from '../data/operations';
import { researchNodes } from '../data/research';
import {
  applyResourceDelta,
  availableResearch,
  clamp,
  logEntry,
  matchesConditions,
  monthLabel,
} from './helpers';
import { pickWeighted } from './rng';
import type {
  EventDefinition,
  GameState,
  PendingEffect,
  TimelineEntry,
  TurnResult,
  ViewKey,
} from './types';

const getEvent = (id: string) => {
  const event = events.find((item) => item.id === id);
  if (!event) {
    throw new Error(`Unknown event: ${id}`);
  }
  return event;
};

export const getActiveEvent = (state: GameState) => getEvent(state.activeEventId);

export const setView = (state: GameState, view: ViewKey): GameState => ({
  ...state,
  activeView: view,
});

export const setSelectedChoice = (state: GameState, choiceId: string): GameState => ({
  ...state,
  selectedChoiceId: choiceId,
});

export const setSelectedOperation = (state: GameState, operationId: string | null): GameState => ({
  ...state,
  selectedOperationId: operationId,
});

export const setActiveResearch = (state: GameState, researchId: string | null): GameState => ({
  ...state,
  research: {
    ...state.research,
    activeId: researchId,
    progress: researchId === state.research.activeId ? state.research.progress : 0,
  },
});

export const selectNextEvent = (state: GameState): Pick<GameState, 'activeEventId' | 'selectedChoiceId' | 'rngState' | 'lastEventIds'> => {
  const eligible = events.filter(
    (item) =>
      matchesConditions(state, item.conditions) &&
      !state.lastEventIds.slice(-3).includes(item.id),
  );
  const pool = eligible.length > 0 ? eligible : events.filter((item) => matchesConditions(state, item.conditions));
  const nextPick = pickWeighted(pool, state.rngState);
  return {
    activeEventId: nextPick.item.id,
    selectedChoiceId: nextPick.item.choices[0].id,
    rngState: nextPick.state,
    lastEventIds: [...state.lastEventIds.slice(-4), nextPick.item.id],
  };
};

const resolvePendingEffects = (state: GameState, logs: TimelineEntry[]) => {
  let resources = state.resources;
  let threat = state.threat;
  const remaining: PendingEffect[] = [];

  state.pendingEffects.forEach((pending) => {
    if (pending.resolveOnTurn > state.turn) {
      remaining.push(pending);
      return;
    }

    resources = applyResourceDelta(resources, pending.effect.resources);
    threat = clamp(threat + (pending.effect.threatDelta ?? 0), 0, 100);
    logs.push(
      logEntry(state, '延迟后果', pending.effect.log, (pending.effect.threatDelta ?? 0) > 0 ? 'bad' : 'neutral'),
    );
  });

  return { resources, threat, remaining };
};

const applyResearchProgress = (state: GameState, logs: TimelineEntry[]) => {
  if (!state.research.activeId) {
    return { research: state.research, completedNodeId: null as string | null };
  }

  const node = researchNodes.find((item) => item.id === state.research.activeId);
  if (!node) {
    return { research: state.research, completedNodeId: null as string | null };
  }

  if (node.blockedByThreat && state.threat >= node.blockedByThreat) {
    const redirectedId = node.redirectTo ?? null;
    logs.push(logEntry(state, '研究受阻', `${node.name}遭遇技术封锁。`, 'bad'));
    return {
      research: {
        ...state.research,
        activeId: redirectedId,
        progress: 0,
        blocked: state.research.blocked.includes(node.id)
          ? state.research.blocked
          : [...state.research.blocked, node.id],
      },
      completedNodeId: null as string | null,
    };
  }

  const progressGain = Math.max(2, Math.floor(state.resources.compute / 12));
  const nextProgress = state.research.progress + progressGain;
  if (nextProgress < node.cost) {
    return {
      research: { ...state.research, progress: nextProgress },
      completedNodeId: null as string | null,
    };
  }

  logs.push(logEntry(state, '研究完成', `${node.name}完成部署。`, 'good'));
  return {
    research: {
      ...state.research,
      activeId: null,
      progress: 0,
      completed: [...state.research.completed, node.id],
    },
    completedNodeId: node.id,
  };
};

const applyResearchEffects = (state: GameState, completedNodeId: string | null) => {
  if (!completedNodeId) {
    return state;
  }

  const node = researchNodes.find((item) => item.id === completedNodeId);
  if (!node) {
    return state;
  }

  const nextFlags = node.effects.flag ? { ...state.flags, [node.effects.flag]: true } : state.flags;
  return {
    ...state,
    flags: nextFlags,
    resources: applyResourceDelta(state.resources, node.effects.resources),
    threat: clamp(state.threat + (node.effects.threatDelta ?? 0), 0, 100),
  };
};

const decrementCooldowns = (cooldowns: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(cooldowns).map(([key, value]) => [key, Math.max(0, value - 1)]),
  );

const updateCharacterReveals = (state: GameState) => ({
  ...state,
  characters: Object.fromEntries(
    Object.entries(state.characters).map(([id, characterState]) => {
      const definition = characters.find((item) => item.id === id);
      const revealed =
        characterState.revealed || (definition?.revealAtThreat !== undefined && state.threat >= definition.revealAtThreat);
      return [id, { ...characterState, revealed }];
    }),
  ),
});

export const getEnding = (state: GameState) => {
  if (state.resources.publicTrust <= 0 || state.resources.exposureRisk >= 100) {
    return {
      status: 'lost' as const,
      endingId: 'collapse',
      endingSummary: '公众信任崩塌或计划完全暴露，指挥体系失去执行能力。',
    };
  }

  if (state.resources.energy <= 0 || state.resources.industrialCapacity <= 0) {
    return {
      status: 'lost' as const,
      endingId: 'blackout',
      endingSummary: '能源与工业系统跌穿安全线，文明进入被动衰退。',
    };
  }

  if (state.turn >= state.maxTurns) {
    if (
      state.resources.deterrence >= 70 &&
      state.resources.publicTrust >= 45 &&
      state.resources.exposureRisk <= 45
    ) {
      return {
        status: 'won' as const,
        endingId: 'coiled-victory',
        endingSummary: '你维持了足够可信的威慑，同时让社会接受长期潜伏战略。',
      };
    }

    if (state.resources.publicTrust >= 55 && state.flags.deepArchives) {
      return {
        status: 'won' as const,
        endingId: 'embers-preserved',
        endingSummary: '你没能压倒危机，但为文明保存了延续火种与重启秩序。',
      };
    }

    return {
      status: 'lost' as const,
      endingId: 'silent-drift',
      endingSummary: '危机被拖入漫长消耗，既未建立威慑，也未完成转型。',
    };
  }

  return null;
};

const applyMonthlyDrift = (state: GameState) => {
  const drift = {
    energy: -2,
    compute: -1,
    publicTrust: state.threat >= 60 ? -3 : -1,
    industrialCapacity: -1,
    deterrence: 0,
    exposureRisk: state.threat >= 55 ? 1 : 0,
  };

  let resources = applyResourceDelta(state.resources, drift);
  if (state.flags.trustProtocols) {
    resources = applyResourceDelta(resources, { publicTrust: 1 });
  }
  return resources;
};

export const canUseOperation = (state: GameState, operationId: string) => {
  const operation = operations.find((item) => item.id === operationId);
  if (!operation) {
    return false;
  }
  if ((state.operationCooldowns[operationId] ?? 0) > 0) {
    return false;
  }
  return Object.entries(operation.costs).every(([key, value]) => state.resources[key as keyof typeof state.resources] >= (value ?? 0));
};

export const executeTurn = (state: GameState): TurnResult => {
  if (state.status !== 'running') {
    return { state, logs: [] };
  }

  const logs: TimelineEntry[] = [];
  const currentEvent = getActiveEvent(state);
  const selectedChoice =
    currentEvent.choices.find((choice) => choice.id === state.selectedChoiceId) ?? currentEvent.choices[0];

  let nextState: GameState = {
    ...state,
    turn: state.turn + 1,
    month: state.month === 12 ? 1 : state.month + 1,
    year: state.month === 12 ? state.year + 1 : state.year,
    operationCooldowns: decrementCooldowns(state.operationCooldowns),
  };

  logs.push(logEntry(state, currentEvent.title, selectedChoice.outcome.log, selectedChoice.outcome.threatDelta && selectedChoice.outcome.threatDelta > 0 ? 'bad' : 'neutral'));

  let resources = applyResourceDelta(nextState.resources, selectedChoice.outcome.resources);
  let threat = clamp(nextState.threat + (selectedChoice.outcome.threatDelta ?? 0), 0, 100);
  const flags = { ...nextState.flags, ...selectedChoice.outcome.flagChanges };
  let researchState = {
    ...nextState.research,
    blocked: selectedChoice.outcome.blockResearch
      ? [...new Set([...nextState.research.blocked, ...selectedChoice.outcome.blockResearch])]
      : nextState.research.blocked,
    completed: selectedChoice.outcome.completeResearch
      ? [...new Set([...nextState.research.completed, ...selectedChoice.outcome.completeResearch])]
      : nextState.research.completed,
  };
  const pendingEffects = [...nextState.pendingEffects];

  selectedChoice.outcome.delayed?.forEach((effect) => {
    pendingEffects.push({ resolveOnTurn: nextState.turn + effect.delay, effect });
  });

  if (nextState.selectedOperationId) {
    const operation = operations.find((item) => item.id === nextState.selectedOperationId);
    if (operation && canUseOperation(state, operation.id)) {
      resources = applyResourceDelta(resources, Object.fromEntries(
        Object.entries(operation.costs).map(([key, value]) => [key, -(value ?? 0)]),
      ));
      resources = applyResourceDelta(resources, operation.effects);
      threat = clamp(threat + (operation.threatDelta ?? 0), 0, 100);
      logs.push(logEntry(state, operation.name, operation.log, operation.threatDelta && operation.threatDelta > 0 ? 'bad' : 'good'));
      nextState.operationCooldowns[operation.id] = operation.cooldown;
    }
  }

  nextState = {
    ...nextState,
    resources,
    threat,
    flags,
    research: researchState,
    pendingEffects,
    selectedOperationId: null,
  };

  const resolved = resolvePendingEffects(nextState, logs);
  nextState = {
    ...nextState,
    resources: resolved.resources,
    threat: resolved.threat,
    pendingEffects: resolved.remaining,
  };

  nextState = {
    ...nextState,
    resources: applyMonthlyDrift(nextState),
  };

  const researchProgress = applyResearchProgress(nextState, logs);
  researchState = researchProgress.research;
  nextState = {
    ...nextState,
    research: researchState,
  };

  nextState = applyResearchEffects(
    {
      ...nextState,
      timeline: [...logs, ...nextState.timeline],
    },
    researchProgress.completedNodeId,
  );

  if (nextState.research.completed.includes('trust-protocols')) {
    nextState.flags = { ...nextState.flags, trustProtocols: true };
  }

  nextState = updateCharacterReveals(nextState);

  nextState = {
    ...nextState,
    timeline: [...logs, ...nextState.timeline].slice(0, 80),
  };

  const ending = getEnding(nextState);
  if (ending) {
    nextState = {
      ...nextState,
      status: ending.status,
      endingId: ending.endingId,
      endingSummary: ending.endingSummary,
      activeView: 'summary',
    };
    logs.push(logEntry(nextState, '终局判定', ending.endingSummary, ending.status === 'won' ? 'good' : 'bad'));
    nextState.timeline = [...logs, ...nextState.timeline].slice(0, 80);
    return { state: nextState, logs };
  }

  const nextEvent = selectNextEvent(nextState);
  nextState = {
    ...nextState,
    ...nextEvent,
  };

  return { state: nextState, logs };
};

export const serializeState = (state: GameState) => JSON.stringify(state);

export const deserializeState = (input: string) => JSON.parse(input) as GameState;

export const getResearchStatus = (state: GameState) => {
  const available = availableResearch(state, researchNodes);
  const redirected = researchNodes
    .filter(
      (node) =>
        node.redirectTo &&
        node.blockedByThreat &&
        state.threat >= node.blockedByThreat &&
        node.prerequisites.every((prerequisite) => state.research.completed.includes(prerequisite)),
    )
    .map((node) => node.redirectTo!)
    .filter((id, index, array) => array.indexOf(id) === index);

  return {
    available,
    redirected,
    monthLabel: monthLabel(state.year, state.month),
  };
};

export const summarizeState = (state: GameState) => {
  const currentEvent: EventDefinition = getActiveEvent(state);
  return {
    month: monthLabel(state.year, state.month),
    eventTitle: currentEvent.title,
    deterrenceBand:
      state.resources.deterrence >= 70 ? '高威慑' : state.resources.deterrence >= 45 ? '脆弱威慑' : '低威慑',
  };
};

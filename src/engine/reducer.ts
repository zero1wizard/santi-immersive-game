import { characters } from '../data/characters';
import { events } from '../data/events';
import { operations } from '../data/operations';
import { researchNodes } from '../data/research';
import { balanceConfig, getGamePhase, getMonthlyDriftForState } from './balance';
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
  BriefingSummary,
  AdvisorRecommendation,
  DecisionRecord,
  EndingDefinition,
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

const getChoiceTone = (choice: EventDefinition['choices'][number]): TimelineEntry['tone'] => {
  const score =
    (choice.outcome.resources?.publicTrust ?? 0) +
    (choice.outcome.resources?.energy ?? 0) +
    (choice.outcome.resources?.industrialCapacity ?? 0) +
    (choice.outcome.resources?.compute ?? 0) +
    (choice.outcome.resources?.deterrence ?? 0) -
    (choice.outcome.resources?.exposureRisk ?? 0) -
    (choice.outcome.threatDelta ?? 0) * 2;

  if (score >= 3) {
    return 'good';
  }
  if (score <= -3) {
    return 'bad';
  }
  return 'neutral';
};

const getConsequenceTags = (choice: EventDefinition['choices'][number]) => {
  const tags: string[] = [];
  const resources = choice.outcome.resources ?? {};

  const resourceLabels: Array<[keyof typeof resources, string]> = [
    ['energy', '能源'],
    ['compute', '算力'],
    ['publicTrust', '信任'],
    ['industrialCapacity', '产能'],
    ['deterrence', '威慑'],
    ['exposureRisk', '暴露'],
  ];

  resourceLabels.forEach(([key, label]) => {
    const value = resources[key];
    if (!value) {
      return;
    }
    tags.push(`${label}${value > 0 ? '+' : ''}${value}`);
  });

  if (choice.outcome.threatDelta) {
    tags.push(`威胁${choice.outcome.threatDelta > 0 ? '+' : ''}${choice.outcome.threatDelta}`);
  }

  return tags.length > 0 ? tags : ['影响待观察'];
};

const createDecisionRecord = (
  state: Pick<GameState, 'turn' | 'year' | 'month'>,
  event: EventDefinition,
  choice: EventDefinition['choices'][number],
): DecisionRecord => ({
  turn: state.turn,
  monthLabel: monthLabel(state.year, state.month),
  eventId: event.id,
  eventTitle: event.title,
  choiceId: choice.id,
  choiceLabel: choice.label,
  summary: choice.consequence,
  tone: getChoiceTone(choice),
  consequenceTags: getConsequenceTags(choice),
});

export const getActiveEvent = (state: GameState) => getEvent(state.activeEventId);

export const endingDefinitions: EndingDefinition[] = [
  {
    id: 'collapse',
    title: '指挥链崩塌',
    status: 'lost',
    summary: '公众信任崩塌或计划完全暴露，指挥体系失去执行能力。',
    conditionText: '公众信任降至 0，或暴露风险升至 100。',
  },
  {
    id: 'blackout',
    title: '漫长断电',
    status: 'lost',
    summary: '能源与工业系统跌穿安全线，文明进入被动衰退。',
    conditionText: '能源或工业产能降至 0。',
  },
  {
    id: 'fractured-hegemony',
    title: '分裂霸权',
    status: 'lost',
    summary: '你撑住了战争机器，却失去了社会共同体，危机转化为长期高压统治。',
    conditionText: '终局回合时威慑至少 78，但公众信任不高于 30 且暴露风险至少 55。',
  },
  {
    id: 'coiled-victory',
    title: '盘旋胜利',
    status: 'won',
    summary: '你维持了足够可信的威慑，同时让社会接受长期潜伏战略。',
    conditionText: '终局回合时威慑至少 68、公众信任至少 46、暴露风险不高于 48。',
  },
  {
    id: 'quiet-constellation',
    title: '静默星群',
    status: 'won',
    summary: '帷幕、约束式智能与稳定社会协同运行，人类学会在注视下继续扩张。',
    conditionText: '终局回合时完成帷幕阵列与约束式指挥智能，公众信任至少 50，暴露风险不高于 35。',
  },
  {
    id: 'embers-preserved',
    title: '余烬留存',
    status: 'won',
    summary: '你没能压倒危机，但为文明保存了延续火种与重启秩序。',
    conditionText: '终局回合时公众信任至少 53，且完成深时档案。',
  },
  {
    id: 'continuity-accord',
    title: '连续性协定',
    status: 'won',
    summary: '危机治理转化为一套被公众接受的长期协定，文明不是幸存，而是稳态续航。',
    conditionText: '终局回合时完成深时档案与信任协议，公众信任至少 66，能源与工业产能都至少 38。',
  },
  {
    id: 'silent-drift',
    title: '静默漂移',
    status: 'lost',
    summary: '危机被拖入漫长消耗，既未建立威慑，也未完成转型。',
    conditionText: '到达终局回合但未满足任何胜利条件。',
  },
];

const hasEndingCondition = (state: GameState, endingId: string): boolean => {
  switch (endingId) {
    case 'collapse':
      return state.resources.publicTrust <= 0 || state.resources.exposureRisk >= 100;
    case 'blackout':
      return state.resources.energy <= 0 || state.resources.industrialCapacity <= 0;
    case 'fractured-hegemony':
      return (
        state.turn >= state.maxTurns &&
        state.resources.deterrence >= balanceConfig.endingThresholds.fracturedHegemony.deterrence &&
        state.resources.publicTrust <= balanceConfig.endingThresholds.fracturedHegemony.publicTrustMax &&
        state.resources.exposureRisk >= balanceConfig.endingThresholds.fracturedHegemony.exposureRisk
      );
    case 'coiled-victory':
      return (
        state.turn >= state.maxTurns &&
        state.resources.deterrence >= balanceConfig.endingThresholds.coiledVictory.deterrence &&
        state.resources.publicTrust >= balanceConfig.endingThresholds.coiledVictory.publicTrust &&
        state.resources.exposureRisk <= balanceConfig.endingThresholds.coiledVictory.exposureRiskMax
      );
    case 'quiet-constellation':
      return (
        state.turn >= state.maxTurns &&
        state.research.completed.includes('veil-array') &&
        state.research.completed.includes('bounded-ai-command') &&
        state.resources.publicTrust >= balanceConfig.endingThresholds.quietConstellation.publicTrust &&
        state.resources.exposureRisk <= balanceConfig.endingThresholds.quietConstellation.exposureRiskMax
      );
    case 'embers-preserved':
      return (
        state.turn >= state.maxTurns &&
        state.resources.publicTrust >= balanceConfig.endingThresholds.embersPreserved.publicTrust &&
        Boolean(state.flags.deepArchives)
      );
    case 'continuity-accord':
      return (
        state.turn >= state.maxTurns &&
        state.research.completed.includes('deep-time-archives') &&
        state.research.completed.includes('trust-protocols') &&
        state.resources.publicTrust >= balanceConfig.endingThresholds.continuityAccord.publicTrust &&
        state.resources.energy >= balanceConfig.endingThresholds.continuityAccord.energy &&
        state.resources.industrialCapacity >= balanceConfig.endingThresholds.continuityAccord.industrialCapacity
      );
    case 'silent-drift':
      return (
        state.turn >= state.maxTurns &&
        !hasEndingCondition(state, 'fractured-hegemony') &&
        !hasEndingCondition(state, 'quiet-constellation') &&
        !hasEndingCondition(state, 'coiled-victory') &&
        !hasEndingCondition(state, 'continuity-accord') &&
        !hasEndingCondition(state, 'embers-preserved')
      );
    default:
      return false;
  }
};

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

  const phase = getGamePhase(state.turn, state.maxTurns);
  const progressConfig = balanceConfig.researchProgressByPhase[phase];
  const progressGain = Math.max(progressConfig.base, Math.floor(state.resources.compute / progressConfig.computeDivisor));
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
    const ending = endingDefinitions.find((item) => item.id === 'collapse')!;
    return {
      status: ending.status,
      endingId: ending.id,
      endingSummary: ending.summary,
    };
  }

  if (state.resources.energy <= 0 || state.resources.industrialCapacity <= 0) {
    const ending = endingDefinitions.find((item) => item.id === 'blackout')!;
    return {
      status: ending.status,
      endingId: ending.id,
      endingSummary: ending.summary,
    };
  }

  if (state.turn >= state.maxTurns) {
    if (
      state.resources.deterrence >= balanceConfig.endingThresholds.fracturedHegemony.deterrence &&
      state.resources.publicTrust <= balanceConfig.endingThresholds.fracturedHegemony.publicTrustMax &&
      state.resources.exposureRisk >= balanceConfig.endingThresholds.fracturedHegemony.exposureRisk
    ) {
      const ending = endingDefinitions.find((item) => item.id === 'fractured-hegemony')!;
      return {
        status: ending.status,
        endingId: ending.id,
        endingSummary: ending.summary,
      };
    }

    if (
      state.research.completed.includes('veil-array') &&
      state.research.completed.includes('bounded-ai-command') &&
      state.resources.publicTrust >= balanceConfig.endingThresholds.quietConstellation.publicTrust &&
      state.resources.exposureRisk <= balanceConfig.endingThresholds.quietConstellation.exposureRiskMax
    ) {
      const ending = endingDefinitions.find((item) => item.id === 'quiet-constellation')!;
      return {
        status: ending.status,
        endingId: ending.id,
        endingSummary: ending.summary,
      };
    }

    if (
      state.resources.deterrence >= balanceConfig.endingThresholds.coiledVictory.deterrence &&
      state.resources.publicTrust >= balanceConfig.endingThresholds.coiledVictory.publicTrust &&
      state.resources.exposureRisk <= balanceConfig.endingThresholds.coiledVictory.exposureRiskMax
    ) {
      const ending = endingDefinitions.find((item) => item.id === 'coiled-victory')!;
      return {
        status: ending.status,
        endingId: ending.id,
        endingSummary: ending.summary,
      };
    }

    if (
      state.research.completed.includes('deep-time-archives') &&
      state.research.completed.includes('trust-protocols') &&
      state.resources.publicTrust >= balanceConfig.endingThresholds.continuityAccord.publicTrust &&
      state.resources.energy >= balanceConfig.endingThresholds.continuityAccord.energy &&
      state.resources.industrialCapacity >= balanceConfig.endingThresholds.continuityAccord.industrialCapacity
    ) {
      const ending = endingDefinitions.find((item) => item.id === 'continuity-accord')!;
      return {
        status: ending.status,
        endingId: ending.id,
        endingSummary: ending.summary,
      };
    }

    if (state.resources.publicTrust >= balanceConfig.endingThresholds.embersPreserved.publicTrust && state.flags.deepArchives) {
      const ending = endingDefinitions.find((item) => item.id === 'embers-preserved')!;
      return {
        status: ending.status,
        endingId: ending.id,
        endingSummary: ending.summary,
      };
    }

    const ending = endingDefinitions.find((item) => item.id === 'silent-drift')!;
    return {
      status: ending.status,
      endingId: ending.id,
      endingSummary: ending.summary,
    };
  }

  return null;
};

const applyMonthlyDrift = (state: GameState) => {
  const drift = getMonthlyDriftForState(state);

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
  const decisionRecord = createDecisionRecord(state, currentEvent, selectedChoice);
  const choiceTone = getChoiceTone(selectedChoice);

  let nextState: GameState = {
    ...state,
    turn: state.turn + 1,
    month: state.month === 12 ? 1 : state.month + 1,
    year: state.month === 12 ? state.year + 1 : state.year,
    operationCooldowns: decrementCooldowns(state.operationCooldowns),
  };

  logs.push(logEntry(state, currentEvent.title, selectedChoice.outcome.log, choiceTone));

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
    decisionHistory: [decisionRecord, ...nextState.decisionHistory].slice(0, 24),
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

export const deserializeState = (input: string) => {
  const parsed = JSON.parse(input) as Partial<GameState>;
  return {
    ...parsed,
    timeline: parsed.timeline ?? [],
    decisionHistory: parsed.decisionHistory ?? [],
    pendingEffects: parsed.pendingEffects ?? [],
    lastEventIds: parsed.lastEventIds ?? [],
  } as GameState;
};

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

export const getBriefingSummary = (state: GameState): BriefingSummary => {
  const currentEvent = getActiveEvent(state);
  const recentConsequences = state.timeline.slice(0, 3).map((entry) => `${entry.monthLabel} · ${entry.detail}`);
  const availableOps = operations
    .filter((operation) => canUseOperation(state, operation.id))
    .map((operation) => `${operation.name} [${operation.shortcut}]`);
  const available = availableResearch(state, researchNodes);

  const threatLabel =
    state.threat >= 70 ? '红色监听窗口' : state.threat >= 50 ? '橙色摩擦窗口' : '蓝色潜伏窗口';
  const publicMood =
    state.resources.publicTrust >= 65
      ? '公众仍愿意跟随危机叙事。'
      : state.resources.publicTrust >= 40
        ? '社会接受度脆弱，需要持续解释与交代。'
        : '社会信任正在滑离控制线。';

  const recommendation =
    state.resources.exposureRisk >= 55
      ? '优先压低暴露风险，避免任何会扩大可观测特征的动作。'
      : state.resources.deterrence < 45
        ? '威慑仍偏弱，建议在保持隐蔽的前提下补强可验证能力。'
        : '维持当前节奏，围绕关键研究与公众耐受度做精细调度。';

  const researchFocus =
    state.research.activeId
      ? `当前主攻 ${researchNodes.find((node) => node.id === state.research.activeId)?.name ?? '未知项目'}，进度 ${state.research.progress}。`
      : available[0]
        ? `建议尽快指定研究：${available[0].name}。`
        : '研究队列暂时枯竭，需要等待条件变化或完成更多前置。';

  return {
    headline: `${currentEvent.category}战况简报`,
    overview: `${currentEvent.title} 已成为本月主导议题，${currentEvent.intel}`,
    threatLabel,
    publicMood,
    recommendation,
    operationReadiness:
      availableOps.length > 0 ? `可立即执行：${availableOps.slice(0, 3).join('，')}` : '所有行动都在冷却或资源不足。',
    researchFocus,
    recentConsequences:
      recentConsequences.length > 0 ? recentConsequences : ['尚无已结算后果，当前窗口仍可塑。'],
  };
};

export const getAdvisorRecommendation = (state: GameState): AdvisorRecommendation => {
  const currentEvent = getActiveEvent(state);
  const choiceMap = Object.fromEntries(currentEvent.choices.map((choice) => [choice.id, choice])) as Record<string, EventDefinition['choices'][number]>;

  if (state.resources.publicTrust <= 36 && choiceMap.stabilize) {
    return {
      choiceId: 'stabilize',
      label: choiceMap.stabilize.label,
      rationale: '公众信任已逼近失控线，优先选择低摩擦方案稳住舆情与制度缓冲。',
    };
  }

  if ((state.resources.exposureRisk >= 48 || state.threat >= 65) && choiceMap.suppress) {
    return {
      choiceId: 'suppress',
      label: choiceMap.suppress.label,
      rationale: '可观测特征已经偏亮，先压低暴露与威胁，避免后续连锁损失扩大。',
    };
  }

  if (state.resources.deterrence <= 42 && state.resources.publicTrust >= 46 && choiceMap.exploit) {
    return {
      choiceId: 'exploit',
      label: choiceMap.exploit.label,
      rationale: '威慑仍偏弱且社会缓冲尚可，当前窗口适合换取中期能力增量。',
    };
  }

  const defaultChoice = currentEvent.choices[0];
  return {
    choiceId: defaultChoice.id,
    label: defaultChoice.label,
    rationale: '当前局势没有明显单点危机，维持稳健节奏并保留后续调整空间。',
  };
};

export const getEndingProgress = (state: GameState) =>
  endingDefinitions.map((ending) => ({
    ...ending,
    achieved: state.endingId === ending.id,
    unlocked: hasEndingCondition(state, ending.id),
  }));

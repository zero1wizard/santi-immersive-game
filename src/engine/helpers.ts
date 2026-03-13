import type {
  EventConditions,
  GameState,
  ResearchNode,
  ResourceKey,
  Resources,
  TimelineEntry,
} from './types';

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export const monthLabel = (year: number, month: number) => `${year}-${MONTHS[month - 1]}`;

export const applyResourceDelta = (
  resources: Resources,
  delta: Partial<Resources> | undefined,
): Resources => {
  if (!delta) {
    return resources;
  }

  const nextResources = { ...resources };
  (Object.keys(delta) as ResourceKey[]).forEach((key) => {
    nextResources[key] = clamp(nextResources[key] + (delta[key] ?? 0), 0, 100);
  });
  return nextResources;
};

export const logEntry = (
  state: Pick<GameState, 'turn' | 'year' | 'month'>,
  title: string,
  detail: string,
  tone: TimelineEntry['tone'],
): TimelineEntry => ({
  turn: state.turn,
  monthLabel: monthLabel(state.year, state.month),
  title,
  detail,
  tone,
});

export const matchesConditions = (state: GameState, conditions?: EventConditions) => {
  if (!conditions) {
    return true;
  }

  if (conditions.minTurn && state.turn < conditions.minTurn) {
    return false;
  }
  if (conditions.maxTurn && state.turn > conditions.maxTurn) {
    return false;
  }
  if (conditions.minThreat && state.threat < conditions.minThreat) {
    return false;
  }
  if (conditions.maxThreat && state.threat > conditions.maxThreat) {
    return false;
  }

  if (conditions.minResource) {
    for (const [key, value] of Object.entries(conditions.minResource) as [ResourceKey, number][]) {
      if (state.resources[key] < value) {
        return false;
      }
    }
  }

  if (conditions.maxResource) {
    for (const [key, value] of Object.entries(conditions.maxResource) as [ResourceKey, number][]) {
      if (state.resources[key] > value) {
        return false;
      }
    }
  }

  if (conditions.completedResearch?.some((item) => !state.research.completed.includes(item))) {
    return false;
  }

  if (conditions.missingResearch?.some((item) => state.research.completed.includes(item))) {
    return false;
  }

  if (conditions.flags?.some((flag) => !state.flags[flag])) {
    return false;
  }

  if (conditions.absentFlags?.some((flag) => Boolean(state.flags[flag]))) {
    return false;
  }

  return true;
};

export const availableResearch = (state: GameState, nodes: ResearchNode[]) =>
  nodes.filter((node) => {
    if (state.research.completed.includes(node.id) || state.research.blocked.includes(node.id)) {
      return false;
    }
    if (node.prerequisites.some((prerequisite) => !state.research.completed.includes(prerequisite))) {
      return false;
    }
    if (node.blockedByThreat && state.threat >= node.blockedByThreat) {
      return false;
    }
    return true;
  });

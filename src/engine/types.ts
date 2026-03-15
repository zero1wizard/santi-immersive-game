export type ResourceKey =
  | 'energy'
  | 'compute'
  | 'publicTrust'
  | 'industrialCapacity'
  | 'deterrence'
  | 'exposureRisk';

export type ViewKey =
  | 'dashboard'
  | 'council'
  | 'research'
  | 'operations'
  | 'timeline'
  | 'decisionMap'
  | 'summary';

export type Status = 'running' | 'won' | 'lost';

export interface Resources {
  energy: number;
  compute: number;
  publicTrust: number;
  industrialCapacity: number;
  deterrence: number;
  exposureRisk: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  role: string;
  faction: string;
  specialty: string;
  publicStance: string;
  hiddenTendency: string;
  revealAtThreat?: number;
}

export interface CharacterState {
  influence: number;
  trust: number;
  revealed: boolean;
}

export interface OperationDefinition {
  id: string;
  name: string;
  description: string;
  cooldown: number;
  costs: Partial<Resources>;
  effects: Partial<Resources>;
  threatDelta?: number;
  trustDelta?: number;
  exposureDelta?: number;
  log: string;
  shortcut: string;
}

export interface ResearchNode {
  id: string;
  name: string;
  field: string;
  tier: number;
  cost: number;
  description: string;
  prerequisites: string[];
  redirectTo?: string;
  blockedByThreat?: number;
  effects: {
    resources?: Partial<Resources>;
    threatDelta?: number;
    flag?: string;
  };
}

export interface EventConditions {
  minTurn?: number;
  maxTurn?: number;
  minThreat?: number;
  maxThreat?: number;
  minResource?: Partial<Resources>;
  maxResource?: Partial<Resources>;
  completedResearch?: string[];
  missingResearch?: string[];
  flags?: string[];
  absentFlags?: string[];
}

export interface DelayedOutcome {
  delay: number;
  resources?: Partial<Resources>;
  threatDelta?: number;
  log: string;
  flag?: { key: string; value: boolean | number | string };
}

export interface ChoiceOutcome {
  resources?: Partial<Resources>;
  threatDelta?: number;
  flagChanges?: Record<string, boolean | number | string>;
  completeResearch?: string[];
  blockResearch?: string[];
  revealCharacters?: string[];
  delayed?: DelayedOutcome[];
  log: string;
}

export interface EventChoice {
  id: string;
  label: string;
  summary: string;
  consequence: string;
  outcome: ChoiceOutcome;
}

export interface EventDefinition {
  id: string;
  title: string;
  category: string;
  description: string;
  intel: string;
  weight: number;
  conditions?: EventConditions;
  choices: EventChoice[];
}

export interface TimelineEntry {
  turn: number;
  monthLabel: string;
  title: string;
  detail: string;
  tone: 'neutral' | 'good' | 'bad';
}

export interface DecisionRecord {
  turn: number;
  monthLabel: string;
  eventId: string;
  eventTitle: string;
  choiceId: string;
  choiceLabel: string;
  summary: string;
  tone: TimelineEntry['tone'];
  consequenceTags: string[];
}

export interface AdvisorRecommendation {
  choiceId: string;
  label: string;
  rationale: string;
}

export interface BriefingSummary {
  headline: string;
  overview: string;
  threatLabel: string;
  publicMood: string;
  recommendation: string;
  operationReadiness: string;
  researchFocus: string;
  recentConsequences: string[];
}

export interface EndingDefinition {
  id: string;
  title: string;
  status: Status;
  summary: string;
  conditionText: string;
}

export interface PendingEffect {
  resolveOnTurn: number;
  effect: DelayedOutcome;
}

export interface ResearchState {
  activeId: string | null;
  progress: number;
  completed: string[];
  blocked: string[];
}

export interface GameFlags {
  [key: string]: boolean | number | string;
}

export interface GameState {
  seed: number;
  rngState: number;
  turn: number;
  maxTurns: number;
  month: number;
  year: number;
  status: Status;
  endingId: string | null;
  endingSummary: string;
  activeView: ViewKey;
  resources: Resources;
  threat: number;
  activeEventId: string;
  selectedChoiceId: string;
  selectedOperationId: string | null;
  operationCooldowns: Record<string, number>;
  research: ResearchState;
  characters: Record<string, CharacterState>;
  flags: GameFlags;
  timeline: TimelineEntry[];
  decisionHistory: DecisionRecord[];
  pendingEffects: PendingEffect[];
  lastEventIds: string[];
}

export interface TurnResult {
  state: GameState;
  logs: TimelineEntry[];
}

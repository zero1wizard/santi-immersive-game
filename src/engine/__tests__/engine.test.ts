import { balanceConfig, getMonthlyDriftForState } from '../balance';
import { deriveDecisionMap } from '../decisionMap';
import { createInitialState } from '../initialState';
import { availableResearch, matchesConditions } from '../helpers';
import { events } from '../../data/events';
import { researchNodes } from '../../data/research';
import { executeTurn, getEnding, getEndingProgress, getResearchStatus, selectNextEvent } from '../reducer';
import { hashSeed, nextRandom } from '../rng';

describe('engine', () => {
  it('hashSeed is deterministic', () => {
    expect(hashSeed('ALPHA')).toBe(hashSeed('ALPHA'));
    expect(hashSeed('ALPHA')).not.toBe(hashSeed('BETA'));
  });

  it('nextRandom produces a stable sequence', () => {
    const first = nextRandom(hashSeed('SEQ'));
    const second = nextRandom(first.state);
    expect(first.value).toBeCloseTo(0.8856, 3);
    expect(second.value).toBeCloseTo(0.0065, 3);
  });

  it('initial state is reproducible for the same seed', () => {
    const left = createInitialState('DFCC');
    const right = createInitialState('DFCC');
    expect(left.activeEventId).toBe(right.activeEventId);
    expect(left.rngState).toBe(right.rngState);
  });

  it('event conditions filter correctly', () => {
    const state = createInitialState('COND');
    const theoryLock = events.find((event) => event.id === 'e25');
    expect(matchesConditions(state, theoryLock?.conditions)).toBe(false);
    expect(matchesConditions({ ...state, threat: 70 }, theoryLock?.conditions)).toBe(true);
  });

  it('executeTurn applies selected choice and operation effects', () => {
    const state = {
      ...createInitialState('TURN'),
      activeEventId: 'e01',
      selectedChoiceId: 'exploit',
      selectedOperationId: 'industrial-surge',
    };
    const result = executeTurn(state).state;
    expect(result.resources.industrialCapacity).toBeGreaterThan(state.resources.industrialCapacity);
    expect(result.resources.exposureRisk).toBeGreaterThan(state.resources.exposureRisk);
    expect(result.timeline[0].title).toBe('轨道噪声激增');
  });

  it('delayed effects resolve on later turns', () => {
    let state = {
      ...createInitialState('DELAY'),
      activeEventId: 'e01',
      selectedChoiceId: 'exploit',
    };
    state = executeTurn(state).state;
    const trustAfterFirstTurn = state.resources.publicTrust;
    const pendingCount = state.pendingEffects.length;
    state = executeTurn(state).state;
    expect(state.resources.publicTrust).toBeLessThanOrEqual(trustAfterFirstTurn);
    expect(state.pendingEffects.length).toBeLessThan(pendingCount);
    expect(state.timeline.some((entry) => entry.title === '延迟后果')).toBe(true);
  });

  it('research is blocked and redirected under high threat', () => {
    const state = {
      ...createInitialState('LOCK'),
      threat: 60,
      research: {
        activeId: 'quantum-lattice',
        progress: 0,
        completed: ['signal-deconvolution'],
        blocked: [],
      },
    };
    const result = executeTurn(state).state;
    expect(result.research.blocked).toContain('quantum-lattice');
    expect(result.research.activeId).toBe('fault-tolerant-heuristics');
    expect(getResearchStatus(result).redirected).toContain('fault-tolerant-heuristics');
  });

  it('availableResearch excludes blocked nodes', () => {
    const state = {
      ...createInitialState('RS'),
      threat: 80,
      research: {
        activeId: null,
        progress: 0,
        completed: ['signal-deconvolution'],
        blocked: ['quantum-lattice'],
      },
    };
    const available = availableResearch(state, researchNodes);
    expect(available.some((node) => node.id === 'quantum-lattice')).toBe(false);
    expect(available.some((node) => node.id === 'fault-tolerant-heuristics')).toBe(true);
  });

  it('selectNextEvent avoids immediate recent repeats when possible', () => {
    const state = {
      ...createInitialState('NEXT'),
      lastEventIds: ['e01', 'e02', 'e03'],
      rngState: hashSeed('NEXT'),
    };
    const next = selectNextEvent(state);
    expect(['e01', 'e02', 'e03']).not.toContain(next.activeEventId);
  });

  it('uses centralized balance drift to soften early runaway losses', () => {
    const drift = getMonthlyDriftForState({
      turn: 3,
      maxTurns: 18,
      threat: 46,
      resources: {
        energy: 22,
        compute: 50,
        publicTrust: 33,
        industrialCapacity: 24,
        deterrence: 30,
        exposureRisk: 18,
      },
    });

    expect(drift.energy).toBe(0);
    expect(drift.publicTrust).toBe(1);
    expect(drift.industrialCapacity).toBe(1);
  });

  it('exposes v0.3 ending thresholds from balance config', () => {
    expect(balanceConfig.endingThresholds.coiledVictory.deterrence).toBe(68);
    expect(balanceConfig.endingThresholds.quietConstellation.exposureRiskMax).toBe(35);
  });

  it('ending logic detects victory and failure', () => {
    const win = getEnding({
      ...createInitialState('WIN'),
      turn: 18,
      resources: {
        energy: 50,
        compute: 50,
        publicTrust: 60,
        industrialCapacity: 50,
        deterrence: 75,
        exposureRisk: 30,
      },
      flags: { lastLightDoctrine: true },
    });
    const loss = getEnding({
      ...createInitialState('LOSS'),
      resources: {
        energy: 50,
        compute: 50,
        publicTrust: 0,
        industrialCapacity: 50,
        deterrence: 30,
        exposureRisk: 70,
      },
    });

    expect(win?.status).toBe('won');
    expect(loss?.status).toBe('lost');
  });

  it('supports new premium ending variants', () => {
    const constellation = getEnding({
      ...createInitialState('CONSTELLATION'),
      turn: 18,
      resources: {
        energy: 52,
        compute: 58,
        publicTrust: 56,
        industrialCapacity: 48,
        deterrence: 68,
        exposureRisk: 28,
      },
      research: {
        activeId: null,
        progress: 0,
        completed: ['veil-array', 'bounded-ai-command'],
        blocked: [],
      },
    });
    const accord = getEnding({
      ...createInitialState('ACCORD'),
      turn: 18,
      resources: {
        energy: 46,
        compute: 54,
        publicTrust: 72,
        industrialCapacity: 44,
        deterrence: 42,
        exposureRisk: 34,
      },
      research: {
        activeId: null,
        progress: 0,
        completed: ['deep-time-archives', 'trust-protocols'],
        blocked: [],
      },
      flags: { deepArchives: true, trustProtocols: true },
    });

    expect(constellation?.endingId).toBe('quiet-constellation');
    expect(accord?.endingId).toBe('continuity-accord');
  });

  it('exposes ending unlock progress for the summary view', () => {
    const progress = getEndingProgress({
      ...createInitialState('PROGRESS'),
      turn: 18,
      resources: {
        energy: 50,
        compute: 52,
        publicTrust: 57,
        industrialCapacity: 50,
        deterrence: 72,
        exposureRisk: 30,
      },
      research: {
        activeId: null,
        progress: 0,
        completed: ['veil-array', 'bounded-ai-command'],
        blocked: [],
      },
    });

    expect(progress.find((ending) => ending.id === 'quiet-constellation')?.unlocked).toBe(true);
    expect(progress.find((ending) => ending.id === 'continuity-accord')?.unlocked).toBe(false);
  });

  it('derives decision map entries and filters by consequence tone', () => {
    const state = createInitialState('MAP');
    const history = [
      {
        turn: state.turn,
        monthLabel: '2087-03',
        eventId: 'e01',
        eventTitle: '轨道噪声激增',
        choiceId: 'stabilize',
        choiceLabel: '稳态处理',
        summary: '稳住了监听窗口。',
        tone: 'good' as const,
        consequenceTags: ['信任+2', '威胁-2'],
      },
      {
        turn: state.turn + 1,
        monthLabel: '2087-04',
        eventId: 'e02',
        eventTitle: '深空回波断裂',
        choiceId: 'exploit',
        choiceLabel: '主动利用',
        summary: '换取了更高威慑。',
        tone: 'bad' as const,
        consequenceTags: ['威慑+2', '暴露+3'],
      },
    ];

    expect(deriveDecisionMap(history, 'all', 10)).toHaveLength(2);
    expect(deriveDecisionMap(history, 'good', 10)[0]?.choiceLabel).toBe('稳态处理');
    expect(deriveDecisionMap(history, 'bad', 10)[0]?.consequenceTags).toContain('暴露+3');
  });
});

import type { GameState, Resources } from './types';

export type GamePhase = 'early' | 'mid' | 'late';

interface ThreatPressureConfig {
  trustPenaltyAt50: number;
  trustPenaltyAt70: number;
  exposureGainAt55: number;
  exposureGainAt75: number;
}

interface EndingThresholds {
  fracturedHegemony: {
    deterrence: number;
    publicTrustMax: number;
    exposureRisk: number;
  };
  coiledVictory: {
    deterrence: number;
    publicTrust: number;
    exposureRiskMax: number;
  };
  quietConstellation: {
    publicTrust: number;
    exposureRiskMax: number;
  };
  embersPreserved: {
    publicTrust: number;
  };
  continuityAccord: {
    publicTrust: number;
    energy: number;
    industrialCapacity: number;
  };
}

export interface BalanceConfig {
  monthlyDriftByPhase: Record<GamePhase, Partial<Resources>>;
  threatPressureByPhase: Record<GamePhase, ThreatPressureConfig>;
  recoveryFloorBonuses: {
    publicTrustFloor: number;
    industrialCapacityFloor: number;
    energyFloor: number;
    publicTrustBonus: number;
    industrialCapacityBonus: number;
    energyBonus: number;
  };
  researchProgressByPhase: Record<GamePhase, { base: number; computeDivisor: number }>;
  endingThresholds: EndingThresholds;
}

export const balanceConfig: BalanceConfig = {
  monthlyDriftByPhase: {
    early: {
      energy: -1,
      compute: 0,
      publicTrust: 0,
      industrialCapacity: 0,
      deterrence: 0,
      exposureRisk: 0,
    },
    mid: {
      energy: -2,
      compute: -1,
      publicTrust: -1,
      industrialCapacity: -1,
      deterrence: 0,
      exposureRisk: 0,
    },
    late: {
      energy: -2,
      compute: -1,
      publicTrust: -1,
      industrialCapacity: -1,
      deterrence: 0,
      exposureRisk: 0,
    },
  },
  threatPressureByPhase: {
    early: {
      trustPenaltyAt50: 0,
      trustPenaltyAt70: 1,
      exposureGainAt55: 0,
      exposureGainAt75: 1,
    },
    mid: {
      trustPenaltyAt50: 1,
      trustPenaltyAt70: 2,
      exposureGainAt55: 1,
      exposureGainAt75: 2,
    },
    late: {
      trustPenaltyAt50: 1,
      trustPenaltyAt70: 3,
      exposureGainAt55: 1,
      exposureGainAt75: 2,
    },
  },
  recoveryFloorBonuses: {
    publicTrustFloor: 34,
    industrialCapacityFloor: 26,
    energyFloor: 24,
    publicTrustBonus: 1,
    industrialCapacityBonus: 1,
    energyBonus: 1,
  },
  researchProgressByPhase: {
    early: { base: 3, computeDivisor: 14 },
    mid: { base: 2, computeDivisor: 13 },
    late: { base: 2, computeDivisor: 12 },
  },
  endingThresholds: {
    fracturedHegemony: {
      deterrence: 78,
      publicTrustMax: 30,
      exposureRisk: 55,
    },
    coiledVictory: {
      deterrence: 68,
      publicTrust: 46,
      exposureRiskMax: 48,
    },
    quietConstellation: {
      publicTrust: 50,
      exposureRiskMax: 35,
    },
    embersPreserved: {
      publicTrust: 53,
    },
    continuityAccord: {
      publicTrust: 66,
      energy: 38,
      industrialCapacity: 38,
    },
  },
};

export const getGamePhase = (turn: number, maxTurns: number): GamePhase => {
  const progress = turn / maxTurns;
  if (progress <= 0.33) {
    return 'early';
  }
  if (progress <= 0.66) {
    return 'mid';
  }
  return 'late';
};

export const getMonthlyDriftForState = (state: Pick<GameState, 'turn' | 'maxTurns' | 'threat' | 'resources'>) => {
  const phase = getGamePhase(state.turn, state.maxTurns);
  const baseDrift = balanceConfig.monthlyDriftByPhase[phase];
  const pressure = balanceConfig.threatPressureByPhase[phase];
  const recovery = balanceConfig.recoveryFloorBonuses;

  return {
    ...baseDrift,
    publicTrust:
      (baseDrift.publicTrust ?? 0) -
      (state.threat >= 70 ? pressure.trustPenaltyAt70 : state.threat >= 50 ? pressure.trustPenaltyAt50 : 0) +
      (state.resources.publicTrust <= recovery.publicTrustFloor ? recovery.publicTrustBonus : 0),
    exposureRisk:
      (baseDrift.exposureRisk ?? 0) +
      (state.threat >= 75 ? pressure.exposureGainAt75 : state.threat >= 55 ? pressure.exposureGainAt55 : 0),
    energy:
      (baseDrift.energy ?? 0) +
      (state.resources.energy <= recovery.energyFloor ? recovery.energyBonus : 0),
    industrialCapacity:
      (baseDrift.industrialCapacity ?? 0) +
      (state.resources.industrialCapacity <= recovery.industrialCapacityFloor ? recovery.industrialCapacityBonus : 0),
  } satisfies Partial<Resources>;
};


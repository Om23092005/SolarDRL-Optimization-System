// src/ai/drl/types.ts
export interface DRLState {
  temperatures: number[];
  dust: number[];
  irradiance: number[];
  isHotspot: boolean[];
  isCritical: boolean[];
  efficiency: number;
  timestamp: number;
}

export interface DRLAction {
  selectedPanelIds: number[];
}

export interface DRLTransition {
  state: DRLState;
  action: DRLAction;
  reward: number;
  nextState: DRLState;
  done: boolean;
}

export interface DRLConfig {
  stateSize: number;
  actionSize: number;
  learningRate: number;
  gamma: number;
  epsilon: number;
  epsilonDecay: number;
  epsilonMin: number;
  batchSize: number;
}

export interface TrainingMetrics {
  episode: number;
  totalReward: number;
  averageReward: number;
  epsilon: number;
  loss: number;
  efficiency: number;
  hotspotsAvoided: number;
}

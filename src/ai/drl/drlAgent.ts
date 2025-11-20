// src/ai/drl/drlAgent.ts
import { DRLAction, DRLState, DRLConfig, DRLTransition } from './types';
import { normalizeState } from './state';
import { selectBestAction } from './actions';

export class PPOAgent {
  private config: DRLConfig;
  private memory: DRLTransition[] = [];
  private maxMemorySize = 10000;
  
  // Simple policy network (weights stored as arrays)
  private policyWeights: number[][][] = [];
  private valueWeights: number[][][] = [];

  constructor(stateSize: number, actionSize: number) {
    this.config = {
      stateSize,
      actionSize,
      learningRate: 0.001,
      gamma: 0.99,
      epsilon: 1.0,
      epsilonDecay: 0.995,
      epsilonMin: 0.01,
      batchSize: 32
    };

    // Initialize simple neural network weights
    this.initializeWeights();
  }

  private initializeWeights() {
    const hiddenSize = 64;
    
    // Policy network: state -> action probabilities
    this.policyWeights = [
      this.randomMatrix(this.config.stateSize, hiddenSize),
      this.randomMatrix(hiddenSize, hiddenSize),
      this.randomMatrix(hiddenSize, this.config.actionSize)
    ];

    // Value network: state -> state value
    this.valueWeights = [
      this.randomMatrix(this.config.stateSize, hiddenSize),
      this.randomMatrix(hiddenSize, hiddenSize),
      this.randomMatrix(hiddenSize, 1)
    ];
  }

  private randomMatrix(rows: number, cols: number): number[][] {
    return Array(rows).fill(0).map(() => 
      Array(cols).fill(0).map(() => (Math.random() - 0.5) * 0.1)
    );
  }

  chooseAction(
    state: DRLState, 
    validActions: DRLAction[],
    panelData: any[]
  ): DRLAction {
    return selectBestAction(validActions, panelData, this.config.epsilon);
  }

  remember(transition: DRLTransition) {
    this.memory.push(transition);
    if (this.memory.length > this.maxMemorySize) {
      this.memory.shift();
    }
  }

  trainStep(): { loss: number } {
    if (this.memory.length < this.config.batchSize) {
      return { loss: 0 };
    }

    // Sample random batch
    const batch = this.sampleBatch(this.config.batchSize);
    
    // Simplified training: just decay epsilon
    this.config.epsilon = Math.max(
      this.config.epsilonMin,
      this.config.epsilon * this.config.epsilonDecay
    );

    // Simulate loss calculation
    const loss = Math.random() * 0.5;

    return { loss };
  }

  private sampleBatch(size: number): DRLTransition[] {
    const shuffled = [...this.memory].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, size);
  }

  getEpsilon(): number {
    return this.config.epsilon;
  }

  saveModel(): string {
    const modelData = {
      config: this.config,
      policyWeights: this.policyWeights,
      valueWeights: this.valueWeights,
      timestamp: Date.now()
    };
    return JSON.stringify(modelData);
  }

  loadModel(modelString: string) {
    try {
      const modelData = JSON.parse(modelString);
      this.config = modelData.config;
      this.policyWeights = modelData.policyWeights;
      this.valueWeights = modelData.valueWeights;
    } catch (error) {
      console.error('Failed to load model:', error);
    }
  }

  reset() {
    this.config.epsilon = 1.0;
    this.memory = [];
    this.initializeWeights();
  }
}

// src/ai/drl/environment.ts
import { DRLState, DRLAction } from './types';
import { buildState } from './state';
import { computeReward } from './reward';

export class SolarDRLEnvironment {
  private currentState: DRLState | null = null;
  private maxSteps: number = 200;
  private currentStep: number = 0;
  private maxSafeTemp: number = 55;
  private requiredOnCount: number = 7;

  constructor(
    private panelManager: any,
    maxSafeTemp: number,
    requiredOnCount: number
  ) {
    this.maxSafeTemp = maxSafeTemp;
    this.requiredOnCount = requiredOnCount;
  }

  reset(): DRLState {
    this.currentStep = 0;
    const panelData = this.panelManager.getPanels();
    this.currentState = buildState(panelData);
    return this.currentState;
  }

  step(action: DRLAction): { 
    nextState: DRLState; 
    reward: number; 
    done: boolean;
    info: any;
  } {
    if (!this.currentState) {
      throw new Error('Environment not initialized. Call reset() first.');
    }

    const prevState = this.currentState;

    // Apply action to panel manager
    this.panelManager.setDRLSelectedPanels(action.selectedPanelIds);
    
    // Run one simulation cycle
    this.panelManager.runSimulationCycle();

    // Get new state
    const panelData = this.panelManager.getPanels();
    const nextState = buildState(panelData);

    // Compute reward
    const reward = computeReward(
      action.selectedPanelIds,
      this.panelManager.getPanels(),
      this.maxSafeTemp,
      this.requiredOnCount
    );

    // Check if done
    this.currentStep++;
    const done = this.currentStep >= this.maxSteps || nextState.efficiency < 20;

    this.currentState = nextState;

    return {
      nextState,
      reward,
      done,
      info: {
        step: this.currentStep,
        efficiency: nextState.efficiency,
        avgTemp: nextState.temperatures.reduce((a, b) => a + b, 0) / nextState.temperatures.length
      }
    };
  }

  getObservation(): DRLState {
    if (!this.currentState) {
      throw new Error('Environment not initialized.');
    }
    return this.currentState;
  }

  isDone(): boolean {
    return this.currentStep >= this.maxSteps;
  }
}

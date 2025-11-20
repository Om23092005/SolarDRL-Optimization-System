// src/ai/drl/training.ts
import { PPOAgent } from './drlAgent';
import { SolarDRLEnvironment } from './environment';
import { generateValidActions } from './actions';
import { TrainingMetrics } from './types';

export async function trainDRLAgent(
  panelManager: any,
  maxSafeTemp: number,
  requiredOnCount: number,
  episodes: number,
  onProgress?: (metrics: TrainingMetrics) => void
): Promise<PPOAgent> {
  
  // Validation checks
  if (!panelManager) {
    throw new Error('Panel manager is required for training');
  }

  const panelCount = panelManager.getDetectedPanelCount();
  if (panelCount <= 0) {
    throw new Error('No panels detected for training');
  }

  if (requiredOnCount <= 0 || requiredOnCount > panelCount) {
    throw new Error(`Invalid required panel count: ${requiredOnCount}. Must be between 1 and ${panelCount}`);
  }

  if (episodes <= 0) {
    throw new Error('Episodes must be greater than 0');
  }

  // Initialize environment
  const env = new SolarDRLEnvironment(panelManager, maxSafeTemp, requiredOnCount);
  
  // Initialize agent
  const agent = new PPOAgent(panelCount * 5 + 1, requiredOnCount);

  const metricsHistory: TrainingMetrics[] = [];

  const episodesForTraining = 50; // Faster training for better user experience

  for (let episode = 1; episode <= episodesForTraining; episode++) {
    let totalReward = 0;
    let hotspotsAvoided = 0;
    let stepCount = 0;
    
    try {
      let state = env.reset();

      // Run episode
      while (!env.isDone() && stepCount < 50) {
        try {
          const panelData = panelManager.getPanels();
          if (!panelData || panelData.length === 0) {
            console.warn(`No panel data available at episode ${episode}, step ${stepCount}`);
            break;
          }

          const hotspotIds = panelData.filter((p: any) => p.is_hotspot).map((p: any) => p.id);
          const criticalIds = panelData.filter((p: any) => p.state === 'CRITICAL').map((p: any) => p.id);

          const validActions = generateValidActions(
            panelCount,
            requiredOnCount,
            hotspotIds,
            criticalIds
          );

          if (validActions.length === 0) {
            console.warn(`No valid actions available at episode ${episode}, step ${stepCount}`);
            break;
          }

          const action = agent.chooseAction(state, validActions, panelData);
          const { nextState, reward, done } = env.step(action);

          // Store transition
          agent.remember({
            state,
            action,
            reward,
            nextState,
            done
          });

          // Train agent
          const { loss } = agent.trainStep();

          totalReward += reward;
          if (action.selectedPanelIds.every(id => !hotspotIds.includes(id))) {
            hotspotsAvoided++;
          }

          state = nextState;
          stepCount++;

          if (done) break;
        } catch (stepError) {
          console.error(`Error in training step ${stepCount} of episode ${episode}:`, stepError);
          // Continue to next step instead of failing entire training
          stepCount++;
        }
      }
    } catch (episodeError) {
      console.error(`Error in episode ${episode}:`, episodeError);
      // Continue to next episode instead of failing entire training
    }

    // Calculate metrics
    const averageReward = metricsHistory.length > 0
      ? metricsHistory.slice(-10).reduce((sum, m) => sum + m.totalReward, 0) / Math.min(10, metricsHistory.length)
      : totalReward;

    const metrics: TrainingMetrics = {
      episode,
      totalReward,
      averageReward,
      epsilon: agent.getEpsilon(),
      loss: 0,
      efficiency: env.getObservation().efficiency,
      hotspotsAvoided
    };

    metricsHistory.push(metrics);

    if (onProgress) {
      onProgress(metrics);
    }

    // Small delay to prevent UI freeze
    if (episode % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  return agent;
}

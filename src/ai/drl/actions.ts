// src/ai/drl/actions.ts
import { DRLAction } from './types';

export function generateValidActions(
  panelCount: number,
  requiredOnCount: number,
  hotspotIds: number[],
  criticalIds: number[]
): DRLAction[] {
  const validPanelIds = Array.from({ length: panelCount }, (_, i) => i + 1)
    .filter(id => !hotspotIds.includes(id) && !criticalIds.includes(id));

  if (validPanelIds.length < requiredOnCount) {
    return [{ selectedPanelIds: validPanelIds }];
  }

  // Generate top N combinations (limit to prevent explosion)
  const combinations: DRLAction[] = [];
  const maxCombinations = 100;

  for (let i = 0; i < Math.min(maxCombinations, 1000); i++) {
    const shuffled = [...validPanelIds].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, requiredOnCount).sort((a, b) => a - b);
    
    // Check if combination already exists
    const exists = combinations.some(c => 
      JSON.stringify(c.selectedPanelIds) === JSON.stringify(selected)
    );
    
    if (!exists) {
      combinations.push({ selectedPanelIds: selected });
    }
  }

  return combinations.slice(0, maxCombinations);
}

export function selectBestAction(
  actions: DRLAction[],
  panelData: any[],
  epsilon: number
): DRLAction {
  // Epsilon-greedy selection
  if (Math.random() < epsilon) {
    // Random exploration
    return actions[Math.floor(Math.random() * actions.length)];
  }

  // Greedy selection based on heuristics
  let bestAction = actions[0];
  let bestScore = -Infinity;

  for (const action of actions) {
    let score = 0;
    
    action.selectedPanelIds.forEach(id => {
      const panel = panelData.find(p => p.id === id);
      if (panel) {
        score += (60 - panel.temperature) * 2; // Lower temp is better
        score += (100 - panel.dust) * 1.5; // Lower dust is better
        score += panel.irradiance / 10; // Higher irradiance is better
      }
    });

    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }

  return bestAction;
}

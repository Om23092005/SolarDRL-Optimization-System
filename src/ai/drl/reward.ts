// src/ai/drl/reward.ts
import { DRLState, DRLAction } from './types';

export function computeReward(
  selectedPanelIds: number[],
  panels: any[],
  maxSafeTemp: number,
  requiredCount: number
): number {
  let reward = 0;
  
  // Critical: Must select exactly the required count
  if (selectedPanelIds.length === requiredCount) {
    reward += 50; // Higher base reward
  } else {
    // Heavy penalty for wrong count
    reward -= Math.abs(selectedPanelIds.length - requiredCount) * 20;
    return reward; // Early return if count is wrong
  }
  
  // CRITICAL: Never select hotspots (project safety requirement)
  const hotspotCount = selectedPanelIds.filter(id => {
    const panel = panels.find(p => p.id === id);
    return panel?.is_hotspot;
  }).length;
  
  if (hotspotCount > 0) {
    reward -= 500; // Massive penalty - this should never happen
    return reward;
  }
  
  // CRITICAL: Never select critical temperature panels
  const criticalCount = selectedPanelIds.filter(id => {
    const panel = panels.find(p => p.id === id);
    return panel?.state === 'CRITICAL';
  }).length;
  
  if (criticalCount > 0) {
    reward -= 300; // Heavy penalty for critical panels
    return reward;
  }
  
  // Calculate efficiency metrics for selected panels
  let totalTemp = 0;
  let totalIrradiance = 0;
  let totalHealth = 0;
  let validPanels = 0;
  
  selectedPanelIds.forEach(id => {
    const panel = panels.find(p => p.id === id);
    if (panel && !panel.is_hotspot && panel.state !== 'CRITICAL') {
      const latestReading = panel.readings[panel.readings.length - 1];
      if (latestReading) {
        totalTemp += latestReading.temperature;
        totalIrradiance += latestReading.irradiance;
        totalHealth += panel.health_score;
        validPanels++;
        
        // Temperature safety (most important for solar panels)
        if (latestReading.temperature <= maxSafeTemp * 0.7) {
          reward += 30; // Big bonus for cool operation
        } else if (latestReading.temperature <= maxSafeTemp * 0.85) {
          reward += 15; // Medium bonus for safe operation
        } else if (latestReading.temperature <= maxSafeTemp) {
          reward += 5; // Small bonus for acceptable operation
        } else {
          reward -= 100; // Heavy penalty for overheating
        }
        
        // High irradiance = more power generation
        if (latestReading.irradiance > 900) {
          reward += 25; // Excellent sunlight
        } else if (latestReading.irradiance > 700) {
          reward += 15; // Good sunlight
        } else if (latestReading.irradiance > 500) {
          reward += 8; // Fair sunlight
        }
        
        // Low dust = better efficiency
        if (latestReading.dust < 10) {
          reward += 15; // Very clean
        } else if (latestReading.dust < 25) {
          reward += 8; // Reasonably clean
        } else if (latestReading.dust > 50) {
          reward -= 10; // Too dusty
        }
        
        // Panel health matters for longevity
        if (panel.health_score > 90) {
          reward += 20; // Excellent health
        } else if (panel.health_score > 75) {
          reward += 10; // Good health
        } else if (panel.health_score < 50) {
          reward -= 15; // Poor health
        }
      }
    }
  });
  
  // Overall system efficiency bonus
  if (validPanels > 0) {
    const avgTemp = totalTemp / validPanels;
    const avgIrradiance = totalIrradiance / validPanels;
    const avgHealth = totalHealth / validPanels;
    
    // Bonus for optimal system performance
    if (avgTemp < maxSafeTemp * 0.8 && avgIrradiance > 750 && avgHealth > 80) {
      reward += 100; // Excellent overall performance
    } else if (avgTemp < maxSafeTemp * 0.9 && avgIrradiance > 600 && avgHealth > 70) {
      reward += 50; // Good overall performance
    }
    
    // Penalty for poor system performance
    if (avgTemp > maxSafeTemp * 0.95) {
      reward -= 50; // System running too hot
    }
  }
  
  return Math.max(reward, -1000); // Cap minimum penalty
}

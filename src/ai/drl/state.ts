// src/ai/drl/state.ts
import { DRLState } from './types';

export function buildState(panelData: any): DRLState {
  const temperatures = panelData.map((p: any) => p.temperature || 25);
  const dust = panelData.map((p: any) => p.dust || 0);
  const irradiance = panelData.map((p: any) => p.irradiance || 0);
  const isHotspot = panelData.map((p: any) => p.is_hotspot || false);
  const isCritical = panelData.map((p: any) => p.state === 'CRITICAL');
  
  // Calculate efficiency (0-100)
  const avgTemp = temperatures.reduce((a, b) => a + b, 0) / temperatures.length;
  const avgIrradiance = irradiance.reduce((a, b) => a + b, 0) / irradiance.length;
  const efficiency = Math.max(0, Math.min(100, 
    100 - (avgTemp - 30) * 2 + avgIrradiance / 10
  ));

  return {
    temperatures,
    dust,
    irradiance,
    isHotspot,
    isCritical,
    efficiency,
    timestamp: Date.now()
  };
}

export function normalizeState(state: DRLState): number[] {
  // Normalize all values to [0, 1] for neural network input
  const normalized: number[] = [];
  
  // Temperatures (assume range 20-80°C)
  state.temperatures.forEach(t => normalized.push((t - 20) / 60));
  
  // Dust (0-100%)
  state.dust.forEach(d => normalized.push(d / 100));
  
  // Irradiance (0-1000 W/m²)
  state.irradiance.forEach(i => normalized.push(i / 1000));
  
  // Boolean flags (already 0 or 1)
  state.isHotspot.forEach(h => normalized.push(h ? 1 : 0));
  state.isCritical.forEach(c => normalized.push(c ? 1 : 0));
  
  // Efficiency (0-100)
  normalized.push(state.efficiency / 100);
  
  return normalized;
}

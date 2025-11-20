// Solar Panel Hotspot Management System
// Implements comprehensive logic for panel detection, IoT simulation, and overheating protection

import { PPOAgent } from '@/ai/drl/drlAgent';
import { buildState } from '@/ai/drl/state';

export interface PanelReading {
  cycle: number;
  temperature: number;
  dust: number;
  irradiance: number;
  timestamp?: string;
}

export interface Panel {
  id: number;
  is_hotspot: boolean;
  state: 'ON' | 'STANDBY' | 'CRITICAL' | 'HOTSPOT';
  readings: PanelReading[];
  health_score: number;
  last_temperature: number;
  last_dust: number;
  last_irradiance: number;
}

export interface SystemConfig {
  detected_panels: number;
  hotspot_panels: number[];
  required_on_panels: number;
  max_safe_temperature: number;
}

export interface SystemStats {
  total_panels: number;
  active_panels: number;
  standby_panels: number;
  hotspot_panels: number;
  critical_panels: number;
  efficiency_percent: number;
  damage_percent: number;
  hotspot_count: number;
}

export class SolarPanelManager {
  private panels: Map<number, Panel> = new Map();
  private config: SystemConfig;
  private currentCycle: number = 0;
  private simulationInterval: NodeJS.Timeout | null = null;
  private onStatsUpdate?: (stats: SystemStats) => void;
  private onPanelUpdate?: (panels: Panel[]) => void;
  
  // DRL Integration
  private drlMode: 'MANUAL' | 'AUTO' | 'DRL' = 'AUTO';
  private drlAgent: PPOAgent | null = null;
  private drlSelectedPanels: number[] = [];

  constructor(config: SystemConfig) {
    this.config = config;
    this.initializePanels();
  }

  // Initialize panels based on detected count, excluding hotspots
  private initializePanels(): void {
    this.panels.clear();
    
    for (let i = 1; i <= this.config.detected_panels; i++) {
      const isHotspot = this.config.hotspot_panels.includes(i);
      
      const panel: Panel = {
        id: i,
        is_hotspot: isHotspot,
        state: isHotspot ? 'HOTSPOT' : 'STANDBY',
        readings: [],
        health_score: isHotspot ? 0 : this.calculateInitialHealthScore(),
        last_temperature: 0,
        last_dust: 0,
        last_irradiance: 0
      };

      this.panels.set(i, panel);
    }

    // Select initial best panels to turn ON
    this.selectBestPanels();
  }

  // Calculate initial health score based on random factors
  private calculateInitialHealthScore(): number {
    // Base score between 70-95
    const baseScore = 70 + Math.random() * 25;
    return Math.round(baseScore * 10) / 10;
  }

  // Generate synthetic IoT readings for non-hotspot panels
  private generateSyntheticReading(panel: Panel, cycle: number): PanelReading {
    if (panel.is_hotspot) {
      return { cycle, temperature: 0, dust: 0, irradiance: 0 };
    }

    // Time of day simulation (0-19 represents 20 cycles of a day)
    const timeOfDay = cycle % 20;
    const hourOfDay = (timeOfDay / 20) * 24; // 0-24 hours

    // Temperature: smooth curve with daily variation
    const baseTemp = 25 + Math.sin((hourOfDay - 6) * Math.PI / 12) * 15; // Peak at noon
    const tempVariation = (Math.random() - 0.5) * 4; // ±2°C variation
    const temperature = Math.max(20, baseTemp + tempVariation + (panel.health_score < 80 ? 5 : 0));

    // Dust: slow increase over time with random variation
    const baseDust = 3 + (cycle * 0.1) + (Math.random() * 2);
    const dust = Math.min(15, baseDust); // Cap at 15%

    // Irradiance: sunrise → noon → sunset pattern
    let irradiance = 0;
    if (hourOfDay >= 6 && hourOfDay <= 18) {
      const solarAngle = Math.sin((hourOfDay - 6) * Math.PI / 12);
      irradiance = solarAngle * (800 + Math.random() * 100); // 0-900 W/m²
      irradiance = Math.max(0, irradiance - (dust * 10)); // Dust reduces irradiance
    }

    const reading: PanelReading = {
      cycle,
      temperature: Math.round(temperature * 10) / 10,
      dust: Math.round(dust * 10) / 10,
      irradiance: Math.round(irradiance),
      timestamp: new Date().toISOString()
    };

    return reading;
  }

  // Calculate health score based on current readings
  private calculateHealthScore(panel: Panel): number {
    if (panel.is_hotspot || panel.readings.length === 0) return 0;

    const latestReading = panel.readings[panel.readings.length - 1];
    
    // Temperature factor (optimal: 25-45°C)
    let tempScore = 100;
    if (latestReading.temperature > 50) tempScore = Math.max(0, 100 - (latestReading.temperature - 50) * 5);
    else if (latestReading.temperature < 25) tempScore = Math.max(0, 100 - (25 - latestReading.temperature) * 3);

    // Dust factor (optimal: <5%)
    const dustScore = Math.max(0, 100 - latestReading.dust * 8);

    // Irradiance factor (higher is better during daylight)
    const irradianceScore = Math.min(100, (latestReading.irradiance / 800) * 100);

    // Weighted average
    const healthScore = (tempScore * 0.4 + dustScore * 0.3 + irradianceScore * 0.3);
    return Math.round(healthScore * 10) / 10;
  }

  // Rank panels based on health score, temperature, dust, and irradiance
  private rankPanels(): Panel[] {
    const healthyPanels = Array.from(this.panels.values())
      .filter(panel => !panel.is_hotspot && panel.state !== 'CRITICAL');

    return healthyPanels.sort((a, b) => {
      // Primary: Health score (higher is better)
      if (Math.abs(a.health_score - b.health_score) > 1) {
        return b.health_score - a.health_score;
      }

      // Secondary: Temperature (lower is better)
      const tempDiff = a.last_temperature - b.last_temperature;
      if (Math.abs(tempDiff) > 2) {
        return tempDiff;
      }

      // Tertiary: Dust level (lower is better)
      const dustDiff = a.last_dust - b.last_dust;
      if (Math.abs(dustDiff) > 0.5) {
        return dustDiff;
      }

      // Quaternary: Irradiance (higher is better)
      return b.last_irradiance - a.last_irradiance;
    });
  }

  // Select best panels to keep ON
  private selectBestPanels(): void {
    // If DRL mode is active and agent exists, use DRL selection
    if (this.drlMode === 'DRL' && this.drlAgent && this.drlSelectedPanels.length > 0) {
      this.selectPanelsToKeepOn();
      return;
    }

    // Otherwise use existing AUTO logic
    const rankedPanels = this.rankPanels();
    const requiredOn = Math.min(this.config.required_on_panels, rankedPanels.length);

    // Reset all non-hotspot panels to STANDBY
    this.panels.forEach(panel => {
      if (!panel.is_hotspot && panel.state !== 'CRITICAL') {
        panel.state = 'STANDBY';
      }
    });

    // Turn ON the best panels
    for (let i = 0; i < requiredOn; i++) {
      if (rankedPanels[i]) {
        rankedPanels[i].state = 'ON';
      }
    }
  }

  // New method to handle panel selection logic
  private selectPanelsToKeepOn(): void {
    // If DRL mode is active and agent exists, use DRL selection
    if (this.drlMode === 'DRL' && this.drlAgent && this.drlSelectedPanels.length > 0) {
      // Reset all non-hotspot panels to STANDBY
      this.panels.forEach(panel => {
        if (!panel.is_hotspot && panel.state !== 'CRITICAL') {
          panel.state = 'STANDBY';
        }
      });

      // Turn ON DRL selected panels
      this.drlSelectedPanels.forEach(panelId => {
        const panel = this.panels.get(panelId);
        if (panel && !panel.is_hotspot && panel.state !== 'CRITICAL') {
          panel.state = 'ON';
        }
      });
      return;
    }

    // Otherwise use existing AUTO logic
    const availablePanels = Array.from(this.panels.values()).filter(
      (p) => !p.is_hotspot && p.state !== 'CRITICAL'
    );

    const rankedPanels = this.rankPanels();
    const requiredOn = Math.min(this.config.required_on_panels, rankedPanels.length);

    // Reset all non-hotspot panels to STANDBY
    this.panels.forEach(panel => {
      if (!panel.is_hotspot && panel.state !== 'CRITICAL') {
        panel.state = 'STANDBY';
      }
    });

    // Turn ON the best panels
    for (let i = 0; i < requiredOn; i++) {
      if (rankedPanels[i]) {
        rankedPanels[i].state = 'ON';
      }
    }
  }

  // Check for overheating and implement protection
  private checkOverheatingProtection(): void {
    const onPanels = Array.from(this.panels.values())
      .filter(panel => panel.state === 'ON');

    let criticalPanelsFound = false;

    onPanels.forEach(panel => {
      if (panel.last_temperature > this.config.max_safe_temperature) {
        panel.state = 'CRITICAL';
        criticalPanelsFound = true;
        console.log(`Panel ${panel.id} overheated (${panel.last_temperature}°C) - turned OFF`);
      }
    });

    // If any panel became critical, reselect best panels
    if (criticalPanelsFound) {
      this.selectBestPanels();
    }
  }

  // Run one simulation cycle
  public runCycle(): void {
    this.currentCycle++;

    // Generate readings for all non-hotspot panels
    this.panels.forEach(panel => {
      if (!panel.is_hotspot) {
        const reading = this.generateSyntheticReading(panel, this.currentCycle);
        panel.readings.push(reading);

        // Keep only last 20 readings
        if (panel.readings.length > 20) {
          panel.readings = panel.readings.slice(-20);
        }

        // Update last values
        panel.last_temperature = reading.temperature;
        panel.last_dust = reading.dust;
        panel.last_irradiance = reading.irradiance;

        // Recalculate health score
        panel.health_score = this.calculateHealthScore(panel);
      }
    });

    // Check for overheating
    this.checkOverheatingProtection();

    // Reselect best panels every few cycles
    if (this.currentCycle % 3 === 0) {
      this.selectBestPanels();
    }

    // Notify listeners
    this.notifyUpdates();
  }

  // Start auto-simulation
  public startSimulation(intervalMs: number = 7000): void {
    this.stopSimulation();
    this.simulationInterval = setInterval(() => {
      this.runCycle();
    }, intervalMs);
  }

  // Stop auto-simulation
  public stopSimulation(): void {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
  }

  // Get current system statistics
  public getSystemStats(): SystemStats {
    const panels = Array.from(this.panels.values());
    
    const activePanels = panels.filter(p => p.state === 'ON').length;
    const standbyPanels = panels.filter(p => p.state === 'STANDBY').length;
    const hotspotPanels = panels.filter(p => p.state === 'HOTSPOT').length;
    const criticalPanels = panels.filter(p => p.state === 'CRITICAL').length;

    // Calculate efficiency based on active panels vs total possible
    const maxPossibleActive = this.config.detected_panels - hotspotPanels;
    const efficiency = maxPossibleActive > 0 ? (activePanels / maxPossibleActive) * 100 : 0;

    // Calculate damage based on hotspots and critical panels
    const damage = ((hotspotPanels + criticalPanels) / this.config.detected_panels) * 100;

    return {
      total_panels: this.config.detected_panels,
      active_panels: activePanels,
      standby_panels: standbyPanels,
      hotspot_panels: hotspotPanels,
      critical_panels: criticalPanels,
      efficiency_percent: Math.round(efficiency * 10) / 10,
      damage_percent: Math.round(damage * 10) / 10,
      hotspot_count: hotspotPanels
    };
  }

  // Get all panels data
  public getAllPanels(): Panel[] {
    return Array.from(this.panels.values()).sort((a, b) => a.id - b.id);
  }

  // Get panels in JSON format for export
  public exportPanelsData(): string {
    const exportData = {
      thermal_image: "/uploaded/thermal_image.png",
      config: this.config,
      cycle: this.currentCycle,
      panels: this.getAllPanels().map(panel => ({
        id: panel.id,
        is_hotspot: panel.is_hotspot,
        state: panel.state,
        health_score: panel.health_score,
        readings: panel.readings
      }))
    };

    return JSON.stringify(exportData, null, 2);
  }

  // Update configuration
  public updateConfig(newConfig: Partial<SystemConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // If panel count or hotspots changed, reinitialize
    if (newConfig.detected_panels || newConfig.hotspot_panels) {
      this.initializePanels();
    } else {
      // Just reselect best panels
      this.selectBestPanels();
    }
    
    this.notifyUpdates();
  }

  // Set update callbacks
  public setUpdateCallbacks(
    onStatsUpdate?: (stats: SystemStats) => void,
    onPanelUpdate?: (panels: Panel[]) => void
  ): void {
    this.onStatsUpdate = onStatsUpdate;
    this.onPanelUpdate = onPanelUpdate;
  }

  // Notify all listeners of updates
  private notifyUpdates(): void {
    if (this.onStatsUpdate) {
      this.onStatsUpdate(this.getSystemStats());
    }
    if (this.onPanelUpdate) {
      this.onPanelUpdate(this.getAllPanels());
    }
  }

  // Reset system
  public reset(): void {
    this.stopSimulation();
    this.currentCycle = 0;
    this.initializePanels();
    this.notifyUpdates();
  }

  // Get panel by ID
  public getPanel(id: number): Panel | undefined {
    return this.panels.get(id);
  }

  // Force panel state change (for testing)
  public setPanelState(id: number, state: Panel['state']): void {
    const panel = this.panels.get(id);
    if (panel && !panel.is_hotspot) {
      panel.state = state;
      this.notifyUpdates();
    }
  }

  // DRL Methods
  public setDRLMode(mode: 'MANUAL' | 'AUTO' | 'DRL'): void {
    this.drlMode = mode;
  }

  public getDRLMode(): 'MANUAL' | 'AUTO' | 'DRL' {
    return this.drlMode;
  }

  public setDRLAgent(agent: PPOAgent): void {
    this.drlAgent = agent;
  }

  public getDRLAgent(): PPOAgent | null {
    return this.drlAgent;
  }

  public setDRLSelectedPanels(panelIds: number[]): void {
    this.drlSelectedPanels = panelIds;
  }

  public getDRLSelectedPanels(): number[] {
    return this.drlSelectedPanels;
  }

  public getDetectedPanelCount(): number {
    return this.config.detected_panels;
  }

  public getPanels(): Panel[] {
    return this.getAllPanels();
  }

  public getCurrentCycle(): number {
    return this.currentCycle;
  }

  public runSimulationCycle(): void {
    this.runCycle();
  }
}

// Utility functions for thermal image analysis
export class ThermalImageAnalyzer {
  // Simulate CNN detection from uploaded image
  static async analyzeThermalImage(imageFile: File): Promise<{
    detected_panels: number;
    hotspot_panels: number[];
    confidence: number;
  }> {
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 1500));

    // For demo purposes, analyze image dimensions or use random data
    // In real implementation, this would use actual CNN model
    
    const detectedPanels = Math.floor(Math.random() * 8) + 12; // 12-20 panels
    const hotspotCount = Math.floor(Math.random() * 3) + 1; // 1-3 hotspots
    
    const hotspotPanels: number[] = [];
    while (hotspotPanels.length < hotspotCount) {
      const randomPanel = Math.floor(Math.random() * detectedPanels) + 1;
      if (!hotspotPanels.includes(randomPanel)) {
        hotspotPanels.push(randomPanel);
      }
    }

    return {
      detected_panels: detectedPanels,
      hotspot_panels: hotspotPanels,
      confidence: 0.85 + Math.random() * 0.1 // 85-95% confidence
    };
  }

  // Create annotated image URL (mock)
  static createAnnotatedImageUrl(originalImage: File): string {
    return URL.createObjectURL(originalImage);
  }
}

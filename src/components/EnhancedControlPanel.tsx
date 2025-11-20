import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Upload, 
  Play, 
  Square, 
  RotateCcw, 
  Settings,
  Thermometer,
  Zap,
  Download,
  Brain
} from 'lucide-react';
import { trainDRLAgent } from '@/ai/drl/training';
import { PPOAgent } from '@/ai/drl/drlAgent';
import { TrainingMetrics } from '@/ai/drl/types';

interface EnhancedControlPanelProps {
  onUploadImage: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRunSimulation: () => void;
  onStopSimulation: () => void;
  onReset: () => void;
  onExportData: () => void;
  totalPanels: number;
  requiredOn: string;
  onRequiredOnChange: (value: string) => void;
  maxSafeTemperature: string;
  onMaxSafeTemperatureChange: (value: string) => void;
  autoSimulate: boolean;
  onToggleAutoSimulate: () => void;
  isSimulationRunning: boolean;
  detectedHotspots: number;
  panelManager: any;
  hasImage: boolean;
}

const EnhancedControlPanel: React.FC<EnhancedControlPanelProps> = ({
  onUploadImage,
  onRunSimulation,
  onStopSimulation,
  onReset,
  onExportData,
  totalPanels,
  requiredOn,
  onRequiredOnChange,
  maxSafeTemperature,
  onMaxSafeTemperatureChange,
  autoSimulate,
  onToggleAutoSimulate,
  isSimulationRunning,
  detectedHotspots,
  panelManager,
  hasImage
}) => {
  const maxAvailablePanels = totalPanels - detectedHotspots;
  const requiredOnNum = parseInt(requiredOn) || 0;
  const isValidRequiredOn = requiredOnNum > 0 && requiredOnNum <= maxAvailablePanels;

  // DRL State
  const [drlMode, setDrlMode] = useState<'MANUAL' | 'AUTO' | 'DRL'>('AUTO');
  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [trainingMetrics, setTrainingMetrics] = useState<TrainingMetrics[]>([]);
  const [drlEnabled, setDrlEnabled] = useState(false);

  // DRL Handlers
  const handleTrainDRL = async () => {
    // Validation checks
    const panelsToKeepOnNum = parseInt(requiredOn) || 0;
    const availablePanels = panelManager?.getPanels()?.filter((p: any) => !p.is_hotspot && p.state !== 'CRITICAL') || [];
    
    if (panelsToKeepOnNum > availablePanels.length) {
      toast.error('Not enough valid panels for training');
      return;
    }

    if (!panelManager) {
      toast.error('Panel manager not initialized');
      return;
    }

    setIsTraining(true);
    setTrainingProgress(0);
    setTrainingMetrics([]);

    try {
      const episodes = 50; // Faster training for better user experience
      const agent = await trainDRLAgent(
        panelManager,
        parseInt(maxSafeTemperature) || 55,
        panelsToKeepOnNum,
        episodes,
        (metrics) => {
          setTrainingMetrics(prev => [...prev, metrics]);
          setTrainingProgress((metrics.episode / episodes) * 100);
        }
      );

      panelManager.setDRLAgent(agent);
      
      // Save model to localStorage
      localStorage.setItem('drl_model', agent.saveModel());
      
      toast.success('DRL Agent trained successfully!');
    } catch (error) {
      console.error('Training error:', error);
      toast.error(`Training failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Reset DRL mode on failure
      setDrlEnabled(false);
      panelManager?.setDRLMode('AUTO');
    } finally {
      setIsTraining(false);
    }
  };

  const handleEnableDRL = () => {
    try {
      if (!panelManager?.getDRLAgent()) {
        toast.error('Please train the DRL agent first');
        return;
      }

      const newMode = drlEnabled ? 'AUTO' : 'DRL';
      setDrlEnabled(!drlEnabled);
      setDrlMode(newMode);
      panelManager.setDRLMode(newMode);
      
      toast.success(drlEnabled ? 'DRL Mode Disabled' : 'DRL Mode Enabled');
    } catch (error) {
      console.error('Error toggling DRL mode:', error);
      toast.error('Failed to toggle DRL mode');
      
      // Reset state on error
      setDrlEnabled(false);
      setDrlMode('AUTO');
    }
  };

  // Load saved model on component mount
  useEffect(() => {
    const savedModel = localStorage.getItem('drl_model');
    if (savedModel && panelManager) {
      try {
        const detectedPanels = panelManager.getDetectedPanelCount();
        const requiredOnNum = parseInt(requiredOn) || 7;
        
        if (detectedPanels <= 0) {
          console.warn('No panels detected, skipping model load');
          return;
        }

        const agent = new PPOAgent(
          detectedPanels * 5 + 1,
          requiredOnNum
        );
        agent.loadModel(savedModel);
        panelManager.setDRLAgent(agent);
        toast.success('Loaded saved DRL model');
      } catch (error) {
        console.error('Failed to load model:', error);
        toast.error('Failed to load saved DRL model');
        
        // Clear corrupted model
        localStorage.removeItem('drl_model');
      }
    }
  }, [panelManager, requiredOn]);

  return (
    <div className="space-y-4">
      {/* Upload Section */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Upload className="w-5 h-5" />
            Step 1: Upload Thermal Image
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Label htmlFor="thermal-upload" className="text-sm text-muted-foreground">
              Upload thermal image for CNN panel detection
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="thermal-upload"
                type="file"
                accept="image/*"
                onChange={onUploadImage}
                className="file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
              />
            </div>
            {totalPanels > 0 && (
              <div className="flex gap-2 text-xs">
                <Badge variant="secondary">
                  {totalPanels} panels detected
                </Badge>
                {detectedHotspots > 0 && (
                  <Badge variant="destructive">
                    {detectedHotspots} hotspots
                  </Badge>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Configuration Section */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings className="w-5 h-5" />
            Step 2: System Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Required ON Panels */}
          <div className="space-y-2">
            <Label htmlFor="required-on" className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Panels to Keep ON
            </Label>
            <Input
              id="required-on"
              type="number"
              min="1"
              max={maxAvailablePanels}
              value={requiredOn}
              onChange={(e) => onRequiredOnChange(e.target.value)}
              placeholder={`Enter 1-${maxAvailablePanels}`}
              className={!isValidRequiredOn && requiredOn ? 'border-red-500' : ''}
            />
            <div className="text-xs text-muted-foreground">
              Available: {maxAvailablePanels} panels (excluding {detectedHotspots} hotspots)
            </div>
            {!isValidRequiredOn && requiredOn && (
              <div className="text-xs text-red-500">
                Must be between 1 and {maxAvailablePanels}
              </div>
            )}
          </div>

          {/* Max Safe Temperature */}
          <div className="space-y-2">
            <Label htmlFor="max-temp" className="flex items-center gap-2">
              <Thermometer className="w-4 h-4" />
              Max Safe Temperature (°C)
            </Label>
            <Input
              id="max-temp"
              type="number"
              min="40"
              max="80"
              value={maxSafeTemperature}
              onChange={(e) => onMaxSafeTemperatureChange(e.target.value)}
              placeholder="e.g., 55"
            />
            <div className="text-xs text-muted-foreground">
              Panels exceeding this temperature will be turned OFF
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DRL Controls Section */}
      <Card className="shadow-lg border-purple-500/30 bg-purple-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg text-purple-400">
            <Brain className="w-5 h-5" />
            🤖 AI-Powered Panel Selection
          </CardTitle>
          <p className="text-sm text-gray-400 mt-2">
            Train an AI agent to automatically select the best panels while avoiding hotspots and maximizing efficiency.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={handleTrainDRL}
              disabled={isTraining || !hasImage || !isValidRequiredOn}
              className="flex items-center gap-2"
              variant="outline"
            >
              {isTraining ? '⏳ Training...' : '🏋️ Train DRL Agent'}
            </Button>
            
            <Button
              onClick={handleEnableDRL}
              disabled={!panelManager?.getDRLAgent()}
              className={`flex items-center gap-2 ${drlEnabled ? 'bg-purple-600' : ''}`}
              variant={drlEnabled ? 'default' : 'outline'}
            >
              {drlEnabled ? '✅ DRL Active' : '▶️ Enable DRL'}
            </Button>
          </div>


          {isTraining && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Training Progress</span>
                <span>{trainingProgress.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all"
                  style={{ width: `${trainingProgress}%` }}
                />
              </div>
              {trainingMetrics.length > 0 && (
                <div className="text-xs text-gray-400">
                  <div>Episode: {trainingMetrics[trainingMetrics.length - 1].episode}</div>
                  <div>Reward: {trainingMetrics[trainingMetrics.length - 1].totalReward.toFixed(2)}</div>
                  <div>Efficiency: {trainingMetrics[trainingMetrics.length - 1].efficiency.toFixed(1)}%</div>
                </div>
              )}
            </div>
          )}

          {drlEnabled && (
            <div className="mt-4 p-3 bg-purple-600/20 rounded-lg border border-purple-500/30">
              <div className="flex items-center gap-2 text-purple-300">
                <Brain className="w-4 h-4" />
                <span className="text-sm font-medium">🤖 AI Agent Active - Optimizing panel selection</span>
              </div>
              <p className="text-xs text-purple-200 mt-1">
                The AI is automatically selecting panels based on temperature, efficiency, and safety.
              </p>
            </div>
          )}

          {!drlEnabled && panelManager?.getDRLAgent() && (
            <div className="mt-4 p-3 bg-blue-600/20 rounded-lg border border-blue-500/30">
              <div className="flex items-center gap-2 text-blue-300">
                <Brain className="w-4 h-4" />
                <span className="text-sm font-medium">✅ AI Agent Ready - Click "Enable DRL" to activate</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Simulation Controls */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Play className="w-5 h-5" />
            Step 3: Run Simulation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Auto Simulation Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label className="text-sm font-medium">Auto Simulation</Label>
              <div className="text-xs text-muted-foreground">
                Continuous IoT readings every 7 seconds
              </div>
            </div>
            <Switch
              checked={autoSimulate}
              onCheckedChange={onToggleAutoSimulate}
              disabled={!totalPanels || !isValidRequiredOn}
            />
          </div>

          {/* Control Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={onRunSimulation}
              disabled={!totalPanels || !isValidRequiredOn || autoSimulate}
              className="flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              Run Once
            </Button>
            
            <Button
              onClick={onStopSimulation}
              disabled={!isSimulationRunning}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Square className="w-4 h-4" />
              Stop
            </Button>
          </div>

          {/* Status Indicator */}
          {isSimulationRunning && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              Simulation running...
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions Section */}
      <Card className="shadow-lg">
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={onExportData}
              disabled={!totalPanels}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export Data
            </Button>
            
            <Button
              onClick={onReset}
              variant="outline"
              className="flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* System Requirements */}
      <Card className="shadow-lg border-muted">
        <CardContent className="pt-6">
          <div className="text-xs text-muted-foreground space-y-1">
            <div className="font-medium mb-2">System Requirements:</div>
            <div>✓ Upload thermal image for panel detection</div>
            <div>✓ Set number of panels to keep ON</div>
            <div>✓ Configure maximum safe temperature</div>
            <div>✓ Hotspot panels are automatically excluded</div>
            <div>✓ Overheating panels are turned OFF automatically</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default EnhancedControlPanel;

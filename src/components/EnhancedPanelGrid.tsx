import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Thermometer, Droplets, Sun, Activity } from 'lucide-react';
import { Panel } from '@/lib/solarPanelManager';

interface EnhancedPanelGridProps {
  panels: Panel[];
  maxSafeTemperature: number;
  panelManager?: any;
}

const EnhancedPanelGrid: React.FC<EnhancedPanelGridProps> = ({ 
  panels, 
  maxSafeTemperature,
  panelManager
}) => {
  const getStateColor = (state: Panel['state']) => {
    switch (state) {
      case 'ON': return 'bg-green-500 border-green-600';
      case 'STANDBY': return 'bg-gray-400 border-gray-500';
      case 'HOTSPOT': return 'bg-red-500 border-red-600';
      case 'CRITICAL': return 'bg-orange-500 border-orange-600';
      default: return 'bg-gray-300 border-gray-400';
    }
  };

  const getStateText = (state: Panel['state']) => {
    switch (state) {
      case 'ON': return 'ON';
      case 'STANDBY': return 'STANDBY';
      case 'HOTSPOT': return 'HOTSPOT';
      case 'CRITICAL': return 'CRITICAL';
      default: return 'UNKNOWN';
    }
  };

  const getLatestReading = (panel: Panel) => {
    return panel.readings.length > 0 ? panel.readings[panel.readings.length - 1] : null;
  };

  const formatGridCols = (panelCount: number) => {
    if (panelCount <= 4) return 'grid-cols-2';
    if (panelCount <= 9) return 'grid-cols-3';
    if (panelCount <= 16) return 'grid-cols-4';
    if (panelCount <= 25) return 'grid-cols-5';
    return 'grid-cols-6';
  };

  return (
    <Card className="shadow-lg">
      <CardContent className="pt-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Solar Panel Grid</h2>
          <div className="flex gap-2 text-xs">
            <Badge className="bg-green-500">ON</Badge>
            <Badge className="bg-gray-400">STANDBY</Badge>
            <Badge className="bg-red-500">HOTSPOT</Badge>
            <Badge className="bg-orange-500">CRITICAL</Badge>
          </div>
        </div>
        
        <div className={`grid ${formatGridCols(panels.length)} gap-3`}>
          {panels.map((panel) => {
            const latestReading = getLatestReading(panel);
            const isOverheating = latestReading && latestReading.temperature > maxSafeTemperature;
            
            return (
              <motion.div
                key={panel.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, delay: panel.id * 0.05 }}
                className={`
                  relative p-3 rounded-lg border-2 text-white font-semibold text-center
                  ${getStateColor(panel.state)}
                  ${isOverheating ? 'animate-pulse' : ''}
                  transition-all duration-300 hover:scale-105
                `}
              >
                {/* Panel ID */}
                <div className="text-lg font-bold mb-1">{panel.id}</div>
                
                {/* State Badge */}
                <div className="text-xs mb-2 opacity-90">
                  {getStateText(panel.state)}
                </div>

                {/* Sensor Readings for non-hotspot panels */}
                {!panel.is_hotspot && latestReading && (
                  <div className="space-y-1 text-xs">
                    {/* Temperature */}
                    <div className="flex items-center justify-center gap-1">
                      <Thermometer className="w-3 h-3" />
                      <span className={isOverheating ? 'text-yellow-200 font-bold' : ''}>
                        {latestReading.temperature.toFixed(1)}°C
                      </span>
                    </div>
                    
                    {/* Dust */}
                    <div className="flex items-center justify-center gap-1">
                      <Droplets className="w-3 h-3" />
                      <span>{latestReading.dust.toFixed(1)}%</span>
                    </div>
                    
                    {/* Irradiance */}
                    <div className="flex items-center justify-center gap-1">
                      <Sun className="w-3 h-3" />
                      <span>{latestReading.irradiance}W</span>
                    </div>
                    
                    {/* Health Score */}
                    <div className="flex items-center justify-center gap-1">
                      <Activity className="w-3 h-3" />
                      <span>{panel.health_score.toFixed(1)}</span>
                    </div>
                  </div>
                )}

                {/* Hotspot indicator */}
                {panel.is_hotspot && (
                  <div className="text-xs opacity-90">
                    NO DATA
                  </div>
                )}

                {/* DRL Badge */}
                {panel.state === 'ON' && panelManager?.getDRLMode() === 'DRL' && (
                  <div className="absolute top-1 left-1 bg-purple-600 text-white text-xs px-2 py-0.5 rounded">
                    🤖 DRL
                  </div>
                )}

                {/* Overheating warning */}
                {isOverheating && (
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full animate-ping"></div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 p-3 bg-muted rounded-lg">
          <div className="text-sm font-medium mb-2">Live Sensor Data:</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Thermometer className="w-3 h-3" />
              <span>Temperature (°C)</span>
            </div>
            <div className="flex items-center gap-1">
              <Droplets className="w-3 h-3" />
              <span>Dust Level (%)</span>
            </div>
            <div className="flex items-center gap-1">
              <Sun className="w-3 h-3" />
              <span>Irradiance (W/m²)</span>
            </div>
            <div className="flex items-center gap-1">
              <Activity className="w-3 h-3" />
              <span>Health Score</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EnhancedPanelGrid;

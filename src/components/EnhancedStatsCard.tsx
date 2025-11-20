import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Zap, 
  AlertTriangle, 
  Shield, 
  Activity,
  Thermometer,
  Eye,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { SystemStats } from '@/lib/solarPanelManager';

interface EnhancedStatsCardProps {
  stats: SystemStats;
  maxSafeTemperature: number;
  currentCycle: number;
}

const EnhancedStatsCard: React.FC<EnhancedStatsCardProps> = ({ 
  stats, 
  maxSafeTemperature,
  currentCycle 
}) => {
  const getEfficiencyColor = (efficiency: number) => {
    if (efficiency >= 80) return 'text-green-600';
    if (efficiency >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getDamageColor = (damage: number) => {
    if (damage <= 10) return 'text-green-600';
    if (damage <= 25) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="w-5 h-5" />
          System Statistics
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Panel Status Overview */}
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Zap className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-600">Active</span>
            </div>
            <div className="text-2xl font-bold text-green-700">
              {stats.active_panels}
            </div>
          </div>
          
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Shield className="w-4 h-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-600">Standby</span>
            </div>
            <div className="text-2xl font-bold text-gray-700">
              {stats.standby_panels}
            </div>
          </div>
          
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <span className="text-sm font-medium text-red-600">Hotspot</span>
            </div>
            <div className="text-2xl font-bold text-red-700">
              {stats.hotspot_panels}
            </div>
          </div>
          
          <div className="text-center p-3 bg-orange-50 rounded-lg">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Thermometer className="w-4 h-4 text-orange-600" />
              <span className="text-sm font-medium text-orange-600">Critical</span>
            </div>
            <div className="text-2xl font-bold text-orange-700">
              {stats.critical_panels}
            </div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="space-y-3">
          {/* Efficiency */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium flex items-center gap-1">
                <TrendingUp className="w-4 h-4" />
                Efficiency
              </span>
              <span className={`text-sm font-bold ${getEfficiencyColor(stats.efficiency_percent)}`}>
                {stats.efficiency_percent.toFixed(1)}%
              </span>
            </div>
            <Progress 
              value={stats.efficiency_percent} 
              className="h-2"
            />
          </div>

          {/* Damage */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium flex items-center gap-1">
                <TrendingDown className="w-4 h-4" />
                Total Damage
              </span>
              <span className={`text-sm font-bold ${getDamageColor(stats.damage_percent)}`}>
                {stats.damage_percent.toFixed(1)}%
              </span>
            </div>
            <Progress 
              value={stats.damage_percent} 
              className="h-2"
            />
          </div>
        </div>

        {/* System Info */}
        <div className="pt-3 border-t space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Panels:</span>
            <span className="font-medium">{stats.total_panels}</span>
          </div>
          
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Hotspot Count:</span>
            <Badge variant={stats.hotspot_count > 0 ? "destructive" : "secondary"}>
              {stats.hotspot_count}
            </Badge>
          </div>
          
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Max Safe Temp:</span>
            <span className="font-medium">{maxSafeTemperature}°C</span>
          </div>
          
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Current Cycle:</span>
            <span className="font-medium">{currentCycle}</span>
          </div>
        </div>

        {/* Status Indicators */}
        <div className="pt-3 border-t">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium flex items-center gap-1">
              <Eye className="w-4 h-4" />
              System Status
            </span>
            <div className="flex gap-1">
              {stats.critical_panels > 0 && (
                <Badge variant="destructive" className="text-xs">
                  CRITICAL
                </Badge>
              )}
              {stats.hotspot_panels > 0 && (
                <Badge variant="destructive" className="text-xs">
                  HOTSPOTS
                </Badge>
              )}
              {stats.critical_panels === 0 && stats.hotspot_panels === 0 && (
                <Badge variant="secondary" className="text-xs">
                  NORMAL
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Performance Summary */}
        <div className="pt-3 border-t bg-muted/50 rounded-lg p-3">
          <div className="text-xs text-muted-foreground text-center">
            {stats.active_panels} of {stats.total_panels - stats.hotspot_panels} available panels active
            {stats.critical_panels > 0 && (
              <span className="block text-orange-600 font-medium mt-1">
                ⚠️ {stats.critical_panels} panel(s) overheated
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EnhancedStatsCard;

import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import EnhancedPanelGrid from "@/components/EnhancedPanelGrid";
import EnhancedStatsCard from "@/components/EnhancedStatsCard";
import EnhancedControlPanel from "@/components/EnhancedControlPanel";
import AnalyticsChart from "@/components/AnalyticsChart";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { 
  SolarPanelManager, 
  ThermalImageAnalyzer, 
  Panel, 
  SystemStats, 
  SystemConfig 
} from "@/lib/solarPanelManager";

interface ChartDataPoint {
  step: number;
  damage: number;
  efficiency: number;
  hotspots: number;
}

export default function EnhancedIndex() {
  const { toast } = useToast();
  
  // Solar Panel Manager instance
  const managerRef = useRef<SolarPanelManager | null>(null);
  
  // State management
  const [panels, setPanels] = useState<Panel[]>([]);
  const [stats, setStats] = useState<SystemStats>({
    total_panels: 0,
    active_panels: 0,
    standby_panels: 0,
    hotspot_panels: 0,
    critical_panels: 0,
    efficiency_percent: 100,
    damage_percent: 0,
    hotspot_count: 0
  });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [currentCycle, setCurrentCycle] = useState<number>(0);
  
  // Configuration state
  const [totalPanels, setTotalPanels] = useState<number>(0);
  const [hotspotPanels, setHotspotPanels] = useState<number[]>([]);
  const [requiredOn, setRequiredOn] = useState<string>("");
  const [maxSafeTemperature, setMaxSafeTemperature] = useState<string>("55");
  
  // UI state
  const [autoSimulate, setAutoSimulate] = useState(false);
  const [isSimulationRunning, setIsSimulationRunning] = useState(false);
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [annotatedImg, setAnnotatedImg] = useState<string | null>(null);

  // Update callbacks for the manager
  const handleStatsUpdate = (newStats: SystemStats) => {
    setStats(newStats);
    setChartData(prev => [
      ...prev,
      {
        step: prev.length + 1,
        damage: newStats.damage_percent,
        efficiency: newStats.efficiency_percent,
        hotspots: newStats.hotspot_count,
      },
    ]);
  };

  const handlePanelUpdate = (newPanels: Panel[]) => {
    setPanels(newPanels);
    setCurrentCycle(prev => prev + 1);
  };

  // Initialize manager when configuration changes
  useEffect(() => {
    if (totalPanels > 0 && requiredOn && maxSafeTemperature) {
      const config: SystemConfig = {
        detected_panels: totalPanels,
        hotspot_panels: hotspotPanels,
        required_on_panels: parseInt(requiredOn),
        max_safe_temperature: parseFloat(maxSafeTemperature)
      };

      if (managerRef.current) {
        managerRef.current.stopSimulation();
      }

      managerRef.current = new SolarPanelManager(config);
      managerRef.current.setUpdateCallbacks(handleStatsUpdate, handlePanelUpdate);
      
      // Initial update
      setPanels(managerRef.current.getAllPanels());
      setStats(managerRef.current.getSystemStats());
      setCurrentCycle(0);
      setIsSimulationRunning(false);
    }
  }, [totalPanels, hotspotPanels, requiredOn, maxSafeTemperature]);

  // Handle auto simulation toggle
  useEffect(() => {
    if (managerRef.current) {
      if (autoSimulate) {
        managerRef.current.startSimulation(7000); // 7 seconds interval
        setIsSimulationRunning(true);
      } else {
        managerRef.current.stopSimulation();
        setIsSimulationRunning(false);
      }
    }
  }, [autoSimulate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (managerRef.current) {
        managerRef.current.stopSimulation();
      }
    };
  }, []);

  // Handle image upload for CNN detection
  const handleUploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Create image preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    try {
      // Use thermal image analyzer
      const analysisResult = await ThermalImageAnalyzer.analyzeThermalImage(file);
      
      setTotalPanels(analysisResult.detected_panels);
      setHotspotPanels(analysisResult.hotspot_panels);
      
      // Create annotated image URL
      setAnnotatedImg(ThermalImageAnalyzer.createAnnotatedImageUrl(file));

      toast({
        title: "CNN Detection Complete",
        description: `Detected ${analysisResult.detected_panels} panels with ${analysisResult.hotspot_panels.length} hotspot(s). Configure system parameters below.`,
      });
    } catch (error) {
      toast({
        title: "Detection Failed",
        description: "Failed to analyze thermal image. Please try again.",
        variant: "destructive",
      });
    }

    event.target.value = "";
  };

  // Run single simulation cycle
  const handleRunSimulation = () => {
    if (!managerRef.current) {
      toast({
        title: "System Not Ready",
        description: "Please upload an image and configure the system first.",
        variant: "destructive",
      });
      return;
    }

    managerRef.current.runCycle();
    
    toast({
      title: "Simulation Cycle Complete",
      description: `Cycle ${currentCycle + 1} executed. Check panel states and readings.`,
    });
  };

  // Stop simulation
  const handleStopSimulation = () => {
    if (managerRef.current) {
      managerRef.current.stopSimulation();
      setIsSimulationRunning(false);
      setAutoSimulate(false);
      
      toast({
        title: "Simulation Stopped",
        description: "Auto-simulation has been stopped.",
      });
    }
  };

  // Toggle auto simulation
  const handleToggleAutoSimulate = () => {
    setAutoSimulate(!autoSimulate);
  };

  // Export data
  const handleExportData = () => {
    if (!managerRef.current) return;

    const panels = managerRef.current.getPanels();
    const drlAgent = managerRef.current.getDRLAgent();
    const drlMode = managerRef.current.getDRLMode();
    
    // Get basic DRL info without detailed metrics
    
    const exportData = {
      thermal_image: uploadedImagePreview || '/uploaded/thermal_image.png',
      config: {
        detected_panels: managerRef.current.getDetectedPanelCount(),
        hotspot_panels: panels.filter((p: any) => p.is_hotspot).map((p: any) => p.id),
        required_on_panels: parseInt(requiredOn) || 0,
        max_safe_temperature: parseFloat(maxSafeTemperature) || 55,
        drl_mode: drlMode,
      },
      drl_agent: drlAgent ? {
        enabled: drlMode === 'DRL',
        selected_panels: managerRef.current.getDRLSelectedPanels(),
        final_epsilon: drlAgent.getEpsilon(),
      } : null,
      cycle: managerRef.current.getCurrentCycle(),
      panels: panels.map((panel: any) => ({
        id: panel.id,
        is_hotspot: panel.is_hotspot,
        state: panel.state,
        health_score: panel.health_score,
        readings: panel.readings,
      })),
      timestamp: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `solar_panel_data_drl_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Data Exported",
      description: `Solar panel data exported for cycle ${currentCycle}.`,
    });
  };

  // Reset system
  const handleReset = () => {
    if (managerRef.current) {
      managerRef.current.stopSimulation();
    }
    
    setTotalPanels(0);
    setHotspotPanels([]);
    setPanels([]);
    setRequiredOn("");
    setMaxSafeTemperature("55");
    setStats({
      total_panels: 0,
      active_panels: 0,
      standby_panels: 0,
      hotspot_panels: 0,
      critical_panels: 0,
      efficiency_percent: 100,
      damage_percent: 0,
      hotspot_count: 0
    });
    setChartData([]);
    setCurrentCycle(0);
    setAutoSimulate(false);
    setIsSimulationRunning(false);
    setUploadedImagePreview(null);
    setAnnotatedImg(null);
    managerRef.current = null;

    toast({
      title: "System Reset",
      description: "All systems restored to initial state",
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background p-6">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center mb-8"
      >
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent mb-3">
          AI-Based Solar Panel Hotspot Management System
        </h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          Advanced prototype with IoT simulation, overheating protection, and intelligent panel selection
        </p>
      </motion.header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto grid lg:grid-cols-3 gap-6 mb-8">
        {/* Panel Grid - Takes 2 columns */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="lg:col-span-2"
        >
          {totalPanels > 0 ? (
            <EnhancedPanelGrid 
              panels={panels} 
              maxSafeTemperature={parseFloat(maxSafeTemperature) || 55}
              panelManager={managerRef.current}
            />
          ) : (
            <Card className="shadow-lg h-full flex items-center justify-center min-h-[400px]">
              <CardContent className="text-center">
                <p className="text-muted-foreground text-lg">
                  Upload a thermal image to begin detection and simulation
                </p>
              </CardContent>
            </Card>
          )}
        </motion.div>

        {/* Sidebar - Stats and Controls */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="space-y-6"
        >
          <EnhancedStatsCard 
            stats={stats} 
            maxSafeTemperature={parseFloat(maxSafeTemperature) || 55}
            currentCycle={currentCycle}
          />
          
          <EnhancedControlPanel
            onUploadImage={handleUploadImage}
            onRunSimulation={handleRunSimulation}
            onStopSimulation={handleStopSimulation}
            onReset={handleReset}
            onExportData={handleExportData}
            totalPanels={totalPanels}
            requiredOn={requiredOn}
            onRequiredOnChange={setRequiredOn}
            maxSafeTemperature={maxSafeTemperature}
            onMaxSafeTemperatureChange={setMaxSafeTemperature}
            autoSimulate={autoSimulate}
            onToggleAutoSimulate={handleToggleAutoSimulate}
            isSimulationRunning={isSimulationRunning}
            detectedHotspots={hotspotPanels.length}
            panelManager={managerRef.current}
            hasImage={!!uploadedImagePreview}
          />

          {/* Thermal Image Preview */}
          {(annotatedImg || uploadedImagePreview) && (
            <Card className="shadow-lg">
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-3">
                  Uploaded Thermal Image
                </h3>
                <img
                  src={annotatedImg || uploadedImagePreview || ""}
                  alt="Thermal Image"
                  className="w-full rounded-lg shadow-md"
                />
                <div className="mt-2 text-xs text-muted-foreground">
                  {totalPanels} panels detected • {hotspotPanels.length} hotspots identified
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>

      {/* Analytics Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="max-w-7xl mx-auto"
      >
        <AnalyticsChart data={chartData} />
      </motion.div>

      {/* Footer */}
      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="text-center mt-12 text-muted-foreground space-y-2"
      >
        <p className="font-semibold text-foreground">
          Enhanced Solar Panel Management System — IoT Simulation + Overheating Protection
        </p>
        <p className="text-sm">
          Real-time sensor monitoring • Intelligent panel selection • Automatic safety controls
        </p>
        <p className="text-xs">
          © 2025 Advanced AI Research Project | Cycle: {currentCycle} | Active: {stats.active_panels}/{totalPanels - hotspotPanels.length}
        </p>
      </motion.footer>
    </div>
  );
}

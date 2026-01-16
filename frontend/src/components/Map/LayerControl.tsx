"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMapStore } from "@/stores/useMapStore";
import { Layers, Sun, Mountain, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function LayerControl() {
  const { 
    showSolarHeatMap, 
    toggleSolarHeatMap,
    activeLayer,
    setActiveLayer
  } = useMapStore();

  return (
    <Card className="absolute top-[60px] right-14 z-10 p-2 bg-background/90 backdrop-blur border-border shadow-lg flex flex-col gap-2">
      <div className="text-xs font-semibold text-muted-foreground px-2 mb-1 uppercase tracking-wider">
        Layers
      </div>
      
      <Button
        variant={showSolarHeatMap ? "default" : "ghost"}
        size="sm"
        onClick={toggleSolarHeatMap}
        className={cn(
          "justify-start gap-2 w-32",
          showSolarHeatMap && "bg-primary text-primary-foreground hover:bg-primary/90"
        )}
      >
        <Sun className="h-4 w-4" />
        <span>Solar Heat</span>
      </Button>

      {/* Future: Satellite/Terrain toggles could go here if managed via activeLayer */}
    </Card>
  );
}

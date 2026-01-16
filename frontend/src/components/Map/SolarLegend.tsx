export function SolarLegend() {
  return (
    <div className="absolute bottom-10 left-4 bg-background/90 backdrop-blur p-4 rounded-lg border border-border shadow-lg z-10 w-64">
      <h3 className="text-sm font-semibold mb-2">Solar Potential (GHI)</h3>
      
      {/* Gradient Bar */}
      <div className="w-full h-4 rounded-full bg-gradient-to-r from-blue-500 via-yellow-400 to-red-500 mb-2" />
      
      {/* Labels */}
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Low</span>
        <span>Moderate</span>
        <span>High</span>
      </div>
      
      <div className="mt-2 text-[10px] text-muted-foreground border-t border-border pt-2">
        Source: NASA GIBS (AIRS Temp)
      </div>
    </div>
  );
}

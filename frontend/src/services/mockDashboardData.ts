export interface MonthlyData {
  month: string;
  irradiance: number; // kWh/m2
  energy: number; // kWh
}

export interface DashboardData {
  solar: {
    monthly: MonthlyData[];
    totalAnnualEnergy: number; // kWh
    peakSunHours: number;
    performanceRatio: number;
  };
  financial: {
    investmentCost: number; // EUR
    annualRevenue: number; // EUR
    paybackPeriod: number; // Years
    roi: number; // %
    co2Savings: number; // Tons/year
  };
}

/**
 * Generates realistic mock data for the dashboard
 */
export const generateMockData = (areaHectares: number): DashboardData => {
  // --- Solar Data Simulation ---
  // Assumption: Berlin latitude ~52.5N
  // Pattern: Low in winter, High in summer
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  // Base irradiance factors for Berlin (approximate)
  const seasonFactor = [0.25, 0.45, 0.8, 1.2, 1.5, 1.6, 1.55, 1.4, 1.0, 0.6, 0.3, 0.2];
  
  // System Sizing: 1 hectare => ~1 MWp (approx 2.5 acres)
  // Let's assume user installs on 50% of the land
  const systemSizeKW = (areaHectares * 10000 * 0.5) / 10; // ~500kW per hectare (very rough thumb rule for ground mount)
  
  const monthlySolar: MonthlyData[] = months.map((month, index) => {
    const irradiance = 100 * seasonFactor[index]; // Rough kWh/m2
    const efficiency = 0.85; // System efficiency
    const energy = irradiance * (systemSizeKW / 1000) * 1000 * efficiency; // Simplified formula
    
    return {
      month,
      irradiance: Number(irradiance.toFixed(1)),
      energy: Number(energy.toFixed(0))
    };
  });

  const totalAnnualSolarEnergy = monthlySolar.reduce((sum, item) => sum + item.energy, 0);

  // --- Financial Simulation ---
  // Capex: ~800 EUR/kWp for Solar
  const investmentCost = systemSizeKW * 800; // Mock cost
  const electricityPrice = 0.08; // 8 cents/kWh (Feed-in tariff)
  const annualRevenue = totalAnnualSolarEnergy * electricityPrice;
  const paybackPeriod = investmentCost / annualRevenue;

  return {
    solar: {
      monthly: monthlySolar,
      totalAnnualEnergy: Number(totalAnnualSolarEnergy.toFixed(0)),
      peakSunHours: 1100, // Avg for Germany
      performanceRatio: 85
    },
    financial: {
      investmentCost: Number(investmentCost.toFixed(0)),
      annualRevenue: Number(annualRevenue.toFixed(0)),
      paybackPeriod: Number(paybackPeriod.toFixed(1)),
      roi: Number(((annualRevenue / investmentCost) * 100).toFixed(1)),
      co2Savings: Number((totalAnnualSolarEnergy * 0.4 / 1000).toFixed(1)) // 0.4kg/kWh approx
    }
  };
};

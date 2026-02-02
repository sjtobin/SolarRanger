export interface MonthlyData {
  month: string;
  irradiance: number; // kWh/m2
  energy: number; // kWh
}

export interface DashboardData {
  solar: {
    monthly: MonthlyData[];
    totalAnnualEnergy: number; // kWh
    systemSizeKW: number; // kWp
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

// Constants for German utility-scale solar farms (2024-2025)
const CONSTANTS = {
  // System Sizing
  GROUND_COVERAGE_RATIO: 0.6, // 60% land usage (modern layout)
  SQM_PER_KWP: 8, // Modern high-efficiency panels (Bifacial)
  // Result: ~750 kWp per Hectare

  // Performance
  PERFORMANCE_RATIO: 0.82, // 82% (industry standard for well-maintained systems)
  ANNUAL_IRRADIANCE_BERLIN: 1100, // kWh/m²/year (Global Tilted Irradiance)

  // Economics (Germany Utility-Scale)
  ELECTRICITY_PRICE_EUR: 0.065, // €0.065/kWh (PPA/Tender price, not retail)
  CAPEX_EUR_PER_KWP: 850, // €850/kWp (ground-mounted systems)

  // Environment
  CO2_FACTOR_KG_PER_KWH: 0.4, // Germany grid emission factor (kg CO2/kWh)
};

/**
 * Generates realistic mock data for German utility-scale solar farm
 * Based on engineering standards and 2024-2025 market conditions
 */
export const generateMockData = (areaHectares: number): DashboardData => {
  // --- 1. System Sizing ---
  // Formula: (Area in sqm * GCR) / sqm_per_kWp
  // 1 Hectare = 10,000 sqm
  // Result: ~750 kWp per Hectare (0.75 MWp/ha)
  const areaSqm = areaHectares * 10000;
  const usableAreaSqm = areaSqm * CONSTANTS.GROUND_COVERAGE_RATIO;
  const systemSizeKW = usableAreaSqm / CONSTANTS.SQM_PER_KWP;

  // --- 2. Energy Production ---
  // Monthly irradiance pattern for Berlin (latitude ~52.5°N)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyIrradianceFactors = [0.04, 0.06, 0.09, 0.12, 0.13, 0.14, 0.13, 0.12, 0.09, 0.06, 0.04, 0.03];
  // These factors sum to ~1.05 to account for some variability

  const monthlySolar: MonthlyData[] = months.map((month, index) => {
    // Monthly irradiance (kWh/m²)
    const monthlyIrradiance = CONSTANTS.ANNUAL_IRRADIANCE_BERLIN * monthlyIrradianceFactors[index];
    
    // Energy formula: E = Capacity(kW) × Irradiance(kWh/m²) × PR
    const monthlyEnergy = systemSizeKW * monthlyIrradiance * CONSTANTS.PERFORMANCE_RATIO;

    return {
      month,
      irradiance: Number(monthlyIrradiance.toFixed(1)),
      energy: Number(monthlyEnergy.toFixed(0))
    };
  });

  const totalAnnualEnergy = monthlySolar.reduce((sum, item) => sum + item.energy, 0);

  // --- 3. Financial Analysis ---
  const investmentCost = systemSizeKW * CONSTANTS.CAPEX_EUR_PER_KWP;
  const annualRevenue = totalAnnualEnergy * CONSTANTS.ELECTRICITY_PRICE_EUR;
  const paybackPeriod = investmentCost / annualRevenue;
  const roi = (annualRevenue / investmentCost) * 100;

  // --- 4. Environmental Impact ---
  // CO2 savings = displaced grid electricity
  const co2SavingsKg = totalAnnualEnergy * CONSTANTS.CO2_FACTOR_KG_PER_KWH;
  const co2SavingsTons = co2SavingsKg / 1000;

  return {
    solar: {
      monthly: monthlySolar,
      totalAnnualEnergy: Number(totalAnnualEnergy.toFixed(0)),
      systemSizeKW: Number(systemSizeKW.toFixed(0)),
      peakSunHours: CONSTANTS.ANNUAL_IRRADIANCE_BERLIN,
      performanceRatio: CONSTANTS.PERFORMANCE_RATIO * 100
    },
    financial: {
      investmentCost: Number(investmentCost.toFixed(0)),
      annualRevenue: Number(annualRevenue.toFixed(0)),
      paybackPeriod: Number(paybackPeriod.toFixed(1)),
      roi: Number(roi.toFixed(1)),
      co2Savings: Number(co2SavingsTons.toFixed(1))
    }
  };
};

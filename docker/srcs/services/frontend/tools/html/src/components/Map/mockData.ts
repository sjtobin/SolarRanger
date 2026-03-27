export const generateMockStats = (area: number) => {
  const energyPerHa = 817757; // kWh
  const revenuePerHa = 53154; // EUR
  const co2PerHa = 327; // tons

  const totalEnergy = area * energyPerHa;
  const monthly = [
    { month: "2024-01", h_kwh_m2: 40, e_kwh: totalEnergy * 0.05 },
    { month: "2024-02", h_kwh_m2: 60, e_kwh: totalEnergy * 0.07 },
    { month: "2024-03", h_kwh_m2: 90, e_kwh: totalEnergy * 0.10 },
    { month: "2024-04", h_kwh_m2: 120, e_kwh: totalEnergy * 0.12 },
    { month: "2024-05", h_kwh_m2: 150, e_kwh: totalEnergy * 0.15 },
    { month: "2024-06", h_kwh_m2: 160, e_kwh: totalEnergy * 0.16 },
    { month: "2024-07", h_kwh_m2: 155, e_kwh: totalEnergy * 0.15 },
    { month: "2024-08", h_kwh_m2: 140, e_kwh: totalEnergy * 0.10 },
    { month: "2024-09", h_kwh_m2: 100, e_kwh: totalEnergy * 0.05 },
    { month: "2024-10", h_kwh_m2: 70, e_kwh: totalEnergy * 0.03 },
    { month: "2024-11", h_kwh_m2: 45, e_kwh: totalEnergy * 0.01 },
    { month: "2024-12", h_kwh_m2: 35, e_kwh: totalEnergy * 0.01 }
  ];

  return {
    business: {
      monthly,
      annual: {
        energy_kwh: totalEnergy,
        h_kwh_m2: 1165,
        cost_eur: area * 600000,
        revenue_eur: area * revenuePerHa,
        payback_years: 11.3,
        roi_percent: 0.0,
        co2_savings_kg: area * co2PerHa * 1000
      },
      system: {
        system_size_kwp: area * 500
      },
      assumptions: {
        pr: 0.82
      }
    }
  };
};

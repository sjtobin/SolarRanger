import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { OverviewCards } from '../OverviewCards';

expect.extend(toHaveNoViolations);

// Mock dependencies
jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('OverviewCards', () => {
  const mockData = {
    annualRevenue: 123456,
    paybackPeriod: 5.5,
    roi: 12.5,
    co2Savings: 45.67,
    totalInvestment: 500000,
    investmentCost: 100000,
  };
  
  const mockTotalEnergy = 78900; // 78.9 MWh

  it('renders all cards with correct titles', () => {
    render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    
    expect(screen.getByText('estAnnualRevenue')).toBeInTheDocument();
    expect(screen.getByText('paybackPeriod')).toBeInTheDocument();
    expect(screen.getByText('solarEnergyOutput')).toBeInTheDocument();
    expect(screen.getByText('co2Savings')).toBeInTheDocument();
  });

  it('formats currency correctly', () => {
    render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    
    // 123,456
    expect(screen.getByText(/€123,456/)).toBeInTheDocument();
  });

  it('formats payback period and ROI correctly', () => {
    render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    
    expect(screen.getByText('5.5 Years')).toBeInTheDocument();
    expect(screen.getByText('12.5%')).toBeInTheDocument();
  });

  it('formats energy output correctly in MWh', () => {
    render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    
    // 78900 kWh -> 78.9 MWh
    expect(screen.getByText('78.9 MWh')).toBeInTheDocument();
  });

  it('formats CO2 savings correctly', () => {
    render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    
    expect(screen.getByText('45.7 Tons')).toBeInTheDocument(); // 45.67 rounded to 1 decimal
  });

  it('should have no accessibility violations', async () => {
    const { container } = render(<OverviewCards data={mockData} totalEnergy={mockTotalEnergy} />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});


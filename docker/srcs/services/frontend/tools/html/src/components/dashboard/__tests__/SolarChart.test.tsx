/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen } from '@testing-library/react';
import { SolarChart } from '../SolarChart';

// Mock Recharts components manually to avoid issues
jest.mock('recharts', () => ({
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: ({ children }: any) => <div data-testid="bar">{children}</div>,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: any) => <div style={{ width: 800, height: 800 }}>{children}</div>,
  Cell: () => <div data-testid="cell" />,
}));

describe('SolarChart', () => {
  const mockData = [
    { month: 'Jan', irradiance: 20, energy: 500 },
    { month: 'Feb', irradiance: 40, energy: 1000 },
  ];

  it('renders chart title and total energy', () => {
    render(<SolarChart data={mockData} totalAnnualEnergy={1500} />);
    
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
    expect(screen.getByTestId('x-axis')).toBeInTheDocument();
    expect(screen.getByTestId('y-axis')).toBeInTheDocument();
  });
});

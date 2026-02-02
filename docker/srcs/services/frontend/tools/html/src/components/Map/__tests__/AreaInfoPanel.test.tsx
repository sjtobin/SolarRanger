import { render, screen, fireEvent } from '@testing-library/react';
import { AreaInfoPanel } from '../AreaInfoPanel';
import { useMapStore } from '@/stores/useMapStore';
import { useRouter, useParams } from 'next/navigation';

// Mock dependencies
jest.mock('@/stores/useMapStore');
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useParams: jest.fn(),
}));

describe('AreaInfoPanel', () => {
  const mockSetSelectedPolygon = jest.fn();
  const mockRouterPush = jest.fn();

  beforeEach(() => {
    (useMapStore as unknown as jest.Mock).mockReturnValue({
      selectedPolygon: {
        type: 'Polygon',
        coordinates: [[[13.4, 52.5], [13.41, 52.5], [13.41, 52.51], [13.4, 52.5]]]
      },
      selectedAreaHectares: 10.5,
      setSelectedPolygon: mockSetSelectedPolygon,
    });

    (useRouter as jest.Mock).mockReturnValue({
      push: mockRouterPush,
    });
    
    (useParams as jest.Mock).mockReturnValue({
      locale: 'en',
    });
  });

  it('renders area information correctly', () => {
    render(<AreaInfoPanel />);
    expect(screen.getByText('10.50')).toBeInTheDocument();
    expect(screen.getByText('hectares')).toBeInTheDocument();
  });

  it('navigates to dashboard on analyze click', () => {
    render(<AreaInfoPanel />);
    
    // Click "Analyze Solar Potential" (updated text)
    const analyzeBtn = screen.getByText(/Analyze Solar Potential/i);
    fireEvent.click(analyzeBtn);
    
    expect(mockRouterPush).toHaveBeenCalledWith(expect.stringContaining('/en/dashboard'));
    expect(mockRouterPush).toHaveBeenCalledWith(expect.stringContaining('area=10.50'));
  });
});

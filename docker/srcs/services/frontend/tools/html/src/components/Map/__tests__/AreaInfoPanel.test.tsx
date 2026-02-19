import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
  const mockSetJobId = jest.fn();
  const mockSetJobStatus = jest.fn();
  const mockSetDownloadUrl = jest.fn();
  const mockSetOverlayBBox = jest.fn();
  const mockSetLegend = jest.fn();

  beforeEach(() => {
    (useMapStore as unknown as jest.Mock).mockReturnValue({
      selectedPolygon: {
        type: 'Polygon',
        coordinates: [[[13.4, 52.5], [13.41, 52.5], [13.41, 52.51], [13.4, 52.5]]]
      },
      selectedAreaHectares: 10.5,
      setSelectedPolygon: mockSetSelectedPolygon,
      map: null,
      jobId: null,
      jobStatus: null,
      downloadUrl: null,
      overlayBBox: null,
      legend: null,
      setJobId: mockSetJobId,
      setJobStatus: mockSetJobStatus,
      setDownloadUrl: mockSetDownloadUrl,
      setOverlayBBox: mockSetOverlayBBox,
      setLegend: mockSetLegend,
    });

    (useRouter as jest.Mock).mockReturnValue({
      push: mockRouterPush,
    });
    
    (useParams as jest.Mock).mockReturnValue({
      locale: 'en',
    });

    global.fetch = jest.fn().mockResolvedValue({
      json: async () => ({ job_id: 'job-123', status: 'RUNNING' }),
    } as Response);
  });

  it('renders area information correctly', () => {
    render(<AreaInfoPanel />);
    expect(screen.getByText('10.50')).toBeInTheDocument();
    expect(screen.getByText('hectares')).toBeInTheDocument();
  });

  it('starts analysis job on analyze click', async () => {
    render(<AreaInfoPanel />);
    
    const analyzeBtn = screen.getByText(/Analyze Solar Potential/i);
    fireEvent.click(analyzeBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/jobs',
        expect.objectContaining({ method: 'POST' })
      );
    });

    expect(mockSetJobStatus).toHaveBeenCalledWith('QUEUED');
    expect(mockSetJobId).toHaveBeenCalledWith('job-123');
    expect(mockSetJobStatus).toHaveBeenCalledWith('RUNNING');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });
});

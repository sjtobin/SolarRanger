import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { SavedAssessmentsList } from '../SavedAssessmentsList';

expect.extend(toHaveNoViolations);
import { assessmentService } from '@/services/apiAssessmentService';
import { useRouter } from 'next/navigation';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useParams: jest.fn(() => ({ locale: 'en' })),
}));

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@/services/apiAssessmentService', () => ({
  assessmentService: {
    list: jest.fn(),
    delete: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
  },
}));

// Mock DashboardEmptyState to simplify testing
jest.mock('../DashboardEmptyState', () => ({
  DashboardEmptyState: () => <div data-testid="empty-state">Empty State</div>,
}));

describe('SavedAssessmentsList', () => {
  const mockRouter = { push: jest.fn() };
  
  const mockAssessments = [
    {
      id: '1',
      name: 'Test Site 1',
      createdAt: new Date().toISOString(),
      areaHectares: 10.5,
      systemSizeKW: 5000, // 5 MW
      annualEnergyMWh: 6000,
      annualRevenue: 300000,
      centerLat: 52.52,
      centerLng: 13.40,
      coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
    },
    {
      id: '2',
      name: 'Test Site 2',
      createdAt: new Date().toISOString(),
      areaHectares: 5.2,
      systemSizeKW: 2500, // 2.5 MW
      annualEnergyMWh: 3000,
      annualRevenue: 150000,
      centerLat: 52.53,
      centerLng: 13.41,
      coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
  });

  it('renders loading state initially', () => {
    // Return a promise that never resolves immediately to test loading state
    (assessmentService.list as jest.Mock).mockReturnValue(new Promise(() => {}));
    
    const { container } = render(<SavedAssessmentsList />);
    
    // Look for the loader icon
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
  });

  it('renders empty state when no assessments exist', async () => {
    (assessmentService.list as jest.Mock).mockResolvedValue([]);
    
    render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });
  });

  it('renders list of assessments correctly', async () => {
    (assessmentService.list as jest.Mock).mockResolvedValue(mockAssessments);
    
    render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Site 1')).toBeInTheDocument();
      expect(screen.getByText('Test Site 2')).toBeInTheDocument();
    });
    
    // Check formatted values - logic splits value and unit
    expect(screen.getByText('10.50')).toBeInTheDocument();
    expect(screen.getByText('5.00')).toBeInTheDocument();
  });

  it('navigates to dashboard on "View Details" click', async () => {
    (assessmentService.list as jest.Mock).mockResolvedValue(mockAssessments);
    
    render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Site 1')).toBeInTheDocument();
    });
    
    // Find all View Details buttons and click the first one
    const viewButtons = screen.getAllByText('viewDetails');
    fireEvent.click(viewButtons[0]);
    
    expect(mockRouter.push).toHaveBeenCalledWith(
      expect.stringContaining('/en/dashboard?area=10.50&id=1')
    );
  });

  it('handles delete action correctly', async () => {
    // Setup for initial load
    (assessmentService.list as jest.Mock)
      .mockResolvedValueOnce(mockAssessments) // Initial load
      .mockResolvedValueOnce([mockAssessments[1]]); // After delete
      
    (assessmentService.delete as jest.Mock).mockResolvedValue(true);
    
    render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Site 1')).toBeInTheDocument();
    });
    
    // Find delete buttons (trash icon is inside) - we can look for button role
    // Filter for delete buttons (checking if they have the onClick handler for delete is hard, 
    // so we assume the small icon buttons are delete params)
    // Actually, create mock with explicit accessibility labels would be better, 
    // but for now let's rely on the structure or use a more specific query if possible.
    // In our component, we can assume the buttons next to "View Details" are delete buttons? No.
    // Let's assume the button with Trash2 icon is the delete button.
    // Easier way: The delete button is an icon button (size="icon").
    
    // Let's use a slightly different approach: Mock the Trash2 and Loader2 icons to have accessible text
    // But since we can't easily mock imports inside the test setup block for icons without jest.mock...
    // Let's rely on finding buttons by role and perhaps index, or modifying the component to have aria-label.
    // Since we provided the component code, let's look at it.
    // It has `onClick={() => handleDelete(assessment.id)}`.
    
    // Let's assume the 3rd button (New Assessment is 1st, then for each card: Delete is 2nd, View is 3rd? No.
    // Layout: 
    // Header: New Assessment button
    // Card 1: Delete button (top right), View button (bottom)
    // Card 2: ...
    
    // So the delete button for first card should be the 2nd button in the DOM (index 1).
    const allButtons = screen.getAllByRole('button');
    const deleteButton = allButtons[1]; 
    
    fireEvent.click(deleteButton);
    
    expect(assessmentService.delete).toHaveBeenCalledWith('1');
    
    await waitFor(() => {
      // Should reload list
      expect(assessmentService.list).toHaveBeenCalledTimes(2);
    });
  });

  it('navigates to map on "New Assessment" click', async () => {
    (assessmentService.list as jest.Mock).mockResolvedValue(mockAssessments);
    
    render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByText('savedAssessmentsTitle')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('newAssessment'));
    
    expect(mockRouter.push).toHaveBeenCalledWith('/en/map');
  });

  it('should have no accessibility violations', async () => {
    (assessmentService.list as jest.Mock).mockResolvedValue(mockAssessments);
    
    const { container } = render(<SavedAssessmentsList />);
    
    await waitFor(() => {
      expect(screen.getByText('Test Site 1')).toBeInTheDocument();
    });
    
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

import { render, screen, fireEvent } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { DashboardEmptyState } from '../DashboardEmptyState';

expect.extend(toHaveNoViolations);
import { useRouter } from 'next/navigation';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useParams: jest.fn(() => ({ locale: 'en' })),
}));

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('DashboardEmptyState', () => {
  const mockRouter = { push: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
  });

  it('renders correctly', () => {
    render(<DashboardEmptyState />);
    
    expect(screen.getByText('emptyStateTitle')).toBeInTheDocument();
    expect(screen.getByText('emptyStateDescription')).toBeInTheDocument();
    expect(screen.getByText('goToMap')).toBeInTheDocument();
  });

  it('navigates to map when button is clicked', () => {
    render(<DashboardEmptyState />);
    
    fireEvent.click(screen.getByText('goToMap'));
    
    expect(mockRouter.push).toHaveBeenCalledWith('/en/map');
  });

  it('should have no accessibility violations', async () => {
    const { container } = render(<DashboardEmptyState />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});


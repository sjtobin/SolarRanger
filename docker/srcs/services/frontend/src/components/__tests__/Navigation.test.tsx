import { render, screen, fireEvent } from "@testing-library/react";
import Navigation from "../layout/Navigation";

// Mock next-intl
jest.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      map: "Map",
      dashboard: "Dashboard",
      team: "Team",
      settings: "Settings",
    };
    return translations[key] || key;
  },
}));

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
  usePathname: () => "/en/dashboard",
}));

// Mock LocaleSwitcher
// Mock LocaleSwitcher
jest.mock("@/components/layout/LocaleSwitcher", () => {
  return function MockLocaleSwitcher() {
    return <div data-testid="locale-switcher">EN</div>;
  };
});

// Mock useAppStore
jest.mock("@/stores", () => {
    const mockState = {
    user: { fullName: "Test User", role: 'admin' },
    sidebarOpen: false,
    isChatOpen: false,
    toggleSidebar: jest.fn(),
    toggleChat: jest.fn(),
    checkAuth: jest.fn(),
  };
  
  return {
    useAppStore: Object.assign(
      () => mockState,
      { getState: () => mockState }
    ),
  };
});

describe("Navigation", () => {
  it("renders without crashing", () => {
    render(<Navigation />);
    expect(screen.getByText("SolarScout")).toBeInTheDocument();
  });

  it("renders navigation links", () => {
    render(<Navigation />);
    
    // Use getAllBy since there are desktop and mobile nav links
    expect(screen.getAllByText("Map").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Dashboard").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Team").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Settings").length).toBeGreaterThanOrEqual(1);
  });

  it("highlights active navigation item", () => {
    render(<Navigation />);
    
    // Dashboard should be active based on mocked pathname
    const dashboardLinks = screen.getAllByText("Dashboard");
    const activeLink = dashboardLinks.find(el => 
      el.closest("a")?.classList.contains("text-primary")
    );
    expect(activeLink).toBeTruthy();
  });

  it("renders locale switcher", () => {
    render(<Navigation />);
    // Check for at least one locale switcher (desktop/mobile)
    expect(screen.getAllByTestId("locale-switcher").length).toBeGreaterThanOrEqual(1);
  });



  it("renders user avatar with initial", () => {
    render(<Navigation />);
    // User is mocked as "Test User", so initial should be "T"
    expect(screen.getByText("T")).toBeInTheDocument();
  });

  it("opens mobile menu when hamburger is clicked", () => {
    render(<Navigation />);
    
    // Find all buttons
    const buttons = screen.getAllByRole("button");
    // First button should be mobile menu toggle
    fireEvent.click(buttons[0]);
    
    // Mobile sidebar should now be visible
    // Check that we have nav links (both desktop and mobile versions)
    const mapLinks = screen.getAllByText("Map");
    expect(mapLinks.length).toBeGreaterThanOrEqual(2);
  });

  it("shows online status indicator", () => {
    const { container } = render(<Navigation />);
    // Green dot for online status
    const greenDot = container.querySelector(".bg-primary.rounded-full.border-2");
    expect(greenDot).toBeInTheDocument();
  });
});

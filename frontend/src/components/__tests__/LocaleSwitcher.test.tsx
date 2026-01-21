import { render, screen, fireEvent } from "@testing-library/react";
import LocaleSwitcher from "../layout/LocaleSwitcher";

// Mock next-intl
jest.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      en: "English",
      de: "Deutsch",
      fr: "Français",
    };
    return translations[key] || key;
  },
}));

// Mock next/navigation
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => "/en/dashboard",
}));

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("renders without crashing", () => {
    render(<LocaleSwitcher />);
    // Multiple EN buttons exist (desktop and mobile)
    const enButtons = screen.getAllByText("EN");
    expect(enButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("shows dropdown when desktop button is clicked", () => {
    render(<LocaleSwitcher />);
    
    // Get all EN buttons and click the first one (desktop)
    const enButtons = screen.getAllByText("EN");
    fireEvent.click(enButtons[0]);
    
    // Should show language options in dropdown
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(screen.getByText("Deutsch")).toBeInTheDocument();
    expect(screen.getByText("Français")).toBeInTheDocument();
  });

  it("changes locale when dropdown option is selected", () => {
    render(<LocaleSwitcher />);
    
    // Open dropdown
    const enButtons = screen.getAllByText("EN");
    fireEvent.click(enButtons[0]);
    
    // Click on Deutsch
    const germanOption = screen.getByText("Deutsch");
    fireEvent.click(germanOption);
    
    // Should navigate to new locale path
    expect(mockPush).toHaveBeenCalledWith("/de/dashboard");
  });

  it("changes locale when mobile pill button is clicked", () => {
    render(<LocaleSwitcher />);
    
    // Mobile pills: DE button
    const deButton = screen.getByText("DE");
    fireEvent.click(deButton);
    
    // Should navigate to German locale
    expect(mockPush).toHaveBeenCalledWith("/de/dashboard");
  });

  it("renders all three locale options in mobile pills", () => {
    render(<LocaleSwitcher />);
    
    expect(screen.getAllByText("EN").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("DE")).toBeInTheDocument();
    expect(screen.getByText("FR")).toBeInTheDocument();
  });
});

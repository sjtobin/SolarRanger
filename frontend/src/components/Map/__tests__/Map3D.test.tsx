import { render, screen, waitFor } from "@testing-library/react";
import Map3D from "../Map3D";
import { useMapStore } from "@/stores/useMapStore";

// Mock mapbox-gl
jest.mock("mapbox-gl", () => ({
  Map: jest.fn(() => ({
    on: jest.fn((event, callback) => {
        if (event === 'load') {
            // Simulate load event immediately for tests
            setTimeout(callback, 0); 
        }
    }),
    addControl: jest.fn(),
    addSource: jest.fn(),
    addLayer: jest.fn(),
    remove: jest.fn(),
    setTerrain: jest.fn(),
    getLayer: jest.fn(),
    setLayoutProperty: jest.fn(),
  })),
  NavigationControl: jest.fn(),
  ScaleControl: jest.fn(),
  GeolocateControl: jest.fn(),
}));

// Mock useMapStore
jest.mock("@/stores/useMapStore");

describe("Map3D", () => {
  const mockSetMap = jest.fn();

  beforeEach(() => {
    process.env.NEXT_PUBLIC_MAPBOX_TOKEN = 'mock-token';
    (useMapStore as unknown as jest.Mock).mockReturnValue({
      setMap: mockSetMap,
      activeLayer: "satellite",
      showFeasibilityView: false,
      showSolarHeatMap: true, // Default true
    });
    // Reset mockSetMap
    mockSetMap.mockClear();
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  });

  it("renders without crashing", () => {
    render(<Map3D />);
    // Initial loading state might be present, but container should be there
    // Note: The structure in Map3D.tsx puts the ref on a div inside.
    // We can query by generic role or text/test-id if we added one.
    // Looking at Map3D.tsx: <div ref={mapContainer} ... />
    // We can assume it renders without throwing.
  });

  it("calls setMap when map initializes", async () => {
    render(<Map3D />);
    await waitFor(() => {
      expect(mockSetMap).toHaveBeenCalled();
    });
  });

  // Additional tests could verify addSource/addLayer calls if we mock the Map instance more deeply
});

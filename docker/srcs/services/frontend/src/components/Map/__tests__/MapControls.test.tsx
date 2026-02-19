import { render } from "@testing-library/react";
import MapControls from "../MapControls";
import { useMapStore } from "@/stores/useMapStore";

// Mock dependencies
jest.mock("mapbox-gl", () => ({
  NavigationControl: jest.fn(),
  GeolocateControl: jest.fn(),
  ScaleControl: jest.fn(),
}));

jest.mock("@mapbox/mapbox-gl-geocoder", () => {
  return jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    addTo: jest.fn(),
  }));
});

jest.mock("@/stores/useMapStore");

describe("MapControls", () => {
  const mockMap = {
    hasControl: jest.fn().mockReturnValue(false),
    addControl: jest.fn(),
  };

  beforeEach(() => {
    (useMapStore as unknown as jest.Mock).mockReturnValue({
      map: mockMap,
    });
    jest.clearAllMocks();
  });

  it("adds controls to the map when map is available", () => {
    render(<MapControls />);
    
    // Should verify controls are added
    // Note: Since we use useEffect, this might run immediately
    expect(mockMap.addControl).toHaveBeenCalled();
  });

  it("does not crash if map is null", () => {
    (useMapStore as unknown as jest.Mock).mockReturnValue({
      map: null,
    });
    render(<MapControls />);
    expect(mockMap.addControl).not.toHaveBeenCalled();
  });
});

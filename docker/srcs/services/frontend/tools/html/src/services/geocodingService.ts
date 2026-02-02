/**
 * Geocoding Service
 * 
 * Uses Mapbox Geocoding API to convert coordinates to place names.
 * @see https://docs.mapbox.com/api/search/geocoding/
 */

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

export interface GeocodingResult {
  placeName: string;
  locality: string | null;  // District/neighborhood
  city: string | null;
  country: string | null;
}

/**
 * Reverse geocode coordinates to get place name
 * @param lat Latitude
 * @param lng Longitude
 * @returns GeocodingResult with place details
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodingResult> {
  if (!MAPBOX_TOKEN) {
    console.warn('Mapbox token not configured');
    return {
      placeName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      locality: null,
      city: null,
      country: null,
    };
  }

  try {
    const response = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&types=locality,place,neighborhood&limit=1`
    );

    if (!response.ok) {
      throw new Error(`Geocoding failed: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.features || data.features.length === 0) {
      return {
        placeName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        locality: null,
        city: null,
        country: null,
      };
    }

    const feature = data.features[0];
    const context = feature.context || [];
    
    // Extract components from context
    const locality = context.find((c: { id: string }) => c.id.startsWith('locality'))?.text 
      || context.find((c: { id: string }) => c.id.startsWith('neighborhood'))?.text
      || feature.text;
    const city = context.find((c: { id: string }) => c.id.startsWith('place'))?.text;
    const country = context.find((c: { id: string }) => c.id.startsWith('country'))?.text;

    // Build readable place name
    let placeName = locality || feature.text;
    if (city && city !== locality) {
      placeName += `, ${city}`;
    }

    return {
      placeName,
      locality,
      city,
      country,
    };
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return {
      placeName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      locality: null,
      city: null,
      country: null,
    };
  }
}

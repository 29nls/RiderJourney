import { throwIfRateLimited } from './error.js';
import { ProviderFailure, type GeocodingProvider, type PlaceResult } from './types.js';

type StadiaGeocodingResponse = {
  features?: Array<{
    id?: string;
    geometry?: { coordinates?: number[] };
    properties?: Record<string, unknown>;
  }>;
};

export class StadiaGeocodingProvider implements GeocodingProvider {
  readonly name = 'stadia';

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string = 'https://api.stadiamaps.com',
  ) {}

  async search(query: string, limit: number): Promise<PlaceResult[]> {
    const url = new URL('/geocoding/v2/autocomplete', this.baseUrl);
    url.searchParams.set('api_key', this.apiKey);
    url.searchParams.set('text', query);
    url.searchParams.set('size', String(limit));
    url.searchParams.set('autocomplete', 'true');
    url.searchParams.set('lang', 'id');

    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    } catch {
      throw new ProviderFailure('PROVIDER_UNAVAILABLE', 'Geocoding provider tidak dapat dihubungi.');
    }
    if (response.status === 429) {
      throwIfRateLimited(response, 'Geocoding provider sedang membatasi permintaan (kuota habis).');
    }
    if (!response.ok) {
      throw new ProviderFailure('PROVIDER_UNAVAILABLE', `Geocoding provider mengembalikan HTTP ${response.status}.`);
    }
    const body = (await response.json().catch(() => null)) as StadiaGeocodingResponse | null;
    if (!body?.features) {
      throw new ProviderFailure('PROVIDER_INVALID_RESPONSE', 'Respons geocoding provider tidak dikenali.');
    }
    const results: PlaceResult[] = [];
    for (const feature of body.features) {
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || coordinates.length < 2) continue;
      const props = feature.properties ?? {};
      const name = String(props.name ?? '').trim();
      if (!name) continue;
      results.push({
        providerRef: feature.id ? `stadia/${feature.id}` : null,
        name,
        category: props.layer ? String(props.layer) : null,
        location: { lat: coordinates[1], lng: coordinates[0] },
      });
    }
    return results;
  }
}

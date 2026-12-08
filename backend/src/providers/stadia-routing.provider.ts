import { throwIfRateLimited } from './error.js';
import { ProviderFailure, type RouteOption, type RouteRequest, type RoutingProvider } from './types.js';

type StadiaTrip = {
  summary?: { length?: number; time?: number };
  legs?: Array<{ shape?: string }>;
};

type StadiaRouteResponse = {
  trip?: StadiaTrip;
  alternates?: Array<{ trip?: StadiaTrip }>;
};

function decodePolyline6(encoded: string): number[][] {
  const coordinates: number[][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coordinates.push([lng / 1e6, lat / 1e6]);
  }
  return coordinates;
}

function toRouteOption(trip: StadiaTrip | undefined, provider: string): RouteOption {
  const length = trip?.summary?.length;
  const time = trip?.summary?.time;
  const shapes = trip?.legs?.map((leg) => leg.shape).filter((shape): shape is string => Boolean(shape)) ?? [];
  if (!length || length <= 0 || time === undefined || time < 0 || shapes.length === 0) {
    throw new ProviderFailure('PROVIDER_INVALID_RESPONSE', 'Respons routing provider tidak dikenali.');
  }
  const coordinates = shapes.flatMap(decodePolyline6);
  if (coordinates.length === 0) {
    throw new ProviderFailure('PROVIDER_INVALID_RESPONSE', 'Geometri rute provider kosong.');
  }
  return {
    distanceM: Math.round(length * 1000),
    durationS: Math.round(time),
    geometry: { type: 'LineString', coordinates },
    provider,
  };
}

export class StadiaRoutingProvider implements RoutingProvider {
  readonly name = 'stadia';

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string = 'https://api.stadiamaps.com',
  ) {}

  async preview(request: RouteRequest): Promise<RouteOption[]> {
    const url = new URL('/route/v1', this.baseUrl);
    url.searchParams.set('api_key', this.apiKey);
    const body = {
      locations: [request.origin, ...request.waypoints, request.destination].map((point) => ({
        lat: point.lat,
        lon: point.lng,
        type: 'break',
      })),
      costing: 'motor_scooter',
      units: 'kilometers',
      alternates: request.alternatives,
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new ProviderFailure('PROVIDER_UNAVAILABLE', 'Routing provider tidak dapat dihubungi.');
    }
    if (response.status === 429) {
      throwIfRateLimited(response, 'Routing provider sedang membatasi permintaan (kuota habis).');
    }
    if (!response.ok) {
      throw new ProviderFailure('PROVIDER_UNAVAILABLE', `Routing provider mengembalikan HTTP ${response.status}.`);
    }
    const payload = (await response.json().catch(() => null)) as StadiaRouteResponse | null;
    if (!payload) {
      throw new ProviderFailure('PROVIDER_INVALID_RESPONSE', 'Respons routing provider tidak dapat dibaca.');
    }
    const trips = [payload.trip, ...(payload.alternates ?? []).map((item) => item.trip)];
    return trips.map((trip) => toRouteOption(trip, 'stadia-motor-scooter'));
  }
}

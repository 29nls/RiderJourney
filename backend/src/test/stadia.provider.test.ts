import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StadiaGeocodingProvider } from '../providers/stadia-geocoding.provider.js';
import { StadiaRoutingProvider } from '../providers/stadia-routing.provider.js';
import { ProviderFailure } from '../providers/types.js';

const originalFetch = globalThis.fetch;
let calls: Array<{ url: string; init?: RequestInit }> = [];

function stubFetch(body: unknown, status = 200): void {
  globalThis.fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  calls = [];
});

test('Stadia maps HTTP 429 to PROVIDER_RATE_LIMITED with Retry-After', async () => {
  globalThis.fetch = async () =>
    new Response('rate limited', { status: 429, headers: { 'retry-after': '120' } });
  const provider = new StadiaRoutingProvider('***', 'https://api.stadiamaps.com');
  await assert.rejects(
    () => provider.preview({ origin: { lat: -6.2, lng: 106.8 }, destination: { lat: -6.3, lng: 106.9 }, waypoints: [], alternatives: false }),
    (error: unknown) => {
      assert.ok(error instanceof ProviderFailure);
      assert.equal(error.code, 'PROVIDER_RATE_LIMITED');
      assert.equal(error.retryAfterSeconds, 120);
      return true;
    },
  );
});

test('Stadia routing uses motor scooter costing and decodes polyline6', async () => {
  stubFetch({
    trip: {
      summary: { length: 12.5, time: 1800 },
      legs: [{ shape: '_p~iF~ps|U_ulLnnqC' }],
    },
    alternates: [
      {
        trip: {
          summary: { length: 14.2, time: 1950 },
          legs: [{ shape: '_p~iF~ps|U' }],
        },
      },
    ],
  });
  const provider = new StadiaRoutingProvider('***', 'https://api.stadiamaps.com');
  const routes = await provider.preview({
    origin: { lat: -6.2, lng: 106.8 },
    destination: { lat: -6.3, lng: 106.9 },
    waypoints: [{ lat: -6.25, lng: 106.85, label: 'Belok' }],
    alternatives: true,
  });

  assert.equal(calls.length, 1);
  const url = new URL(calls[0].url);
  assert.equal(url.origin, 'https://api.stadiamaps.com');
  assert.equal(url.pathname, '/route/v1');
  assert.equal(url.searchParams.get('api_key'), '***');
  const body = JSON.parse(String(calls[0].init?.body));
  assert.equal(body.costing, 'motor_scooter');
  assert.equal(body.units, 'kilometers');
  assert.equal(body.alternates, true);
  assert.deepEqual(body.locations, [
    { lat: -6.2, lon: 106.8, type: 'break' },
    { lat: -6.25, lon: 106.85, type: 'break' },
    { lat: -6.3, lon: 106.9, type: 'break' },
  ]);
  assert.equal(routes.length, 2);
  assert.equal(routes[0].provider, 'stadia-motor-scooter');
  assert.equal(routes[0].distanceM, 12500);
  assert.equal(routes[0].durationS, 1800);
  assert.deepEqual(routes[0].geometry.coordinates[0], [-12.02, 3.85]);
  assert.equal(routes[1].distanceM, 14200);
});

test('Stadia routing rejects malformed geometry without inventing a route', async () => {
  stubFetch({ trip: { summary: { length: 1, time: 2 }, legs: [] } });
  const provider = new StadiaRoutingProvider('***');
  await assert.rejects(
    () =>
      provider.preview({
        origin: { lat: 0, lng: 0 },
        destination: { lat: 1, lng: 1 },
        waypoints: [],
        alternatives: false,
      }),
    (error: unknown) => error instanceof ProviderFailure && error.code === 'PROVIDER_INVALID_RESPONSE',
  );
});

test('Stadia geocoding sends autocomplete query and maps place results', async () => {
  stubFetch({
    features: [
      {
        id: 'loc-1',
        geometry: { coordinates: [106.8123, -6.2012] },
        properties: { name: 'Jalan Braga', layer: 'street' },
      },
    ],
  });
  const provider = new StadiaGeocodingProvider('***', 'https://api-eu.stadiamaps.com');
  const results = await provider.search('braga', 5);

  assert.equal(calls.length, 1);
  const url = new URL(calls[0].url);
  assert.equal(url.origin, 'https://api-eu.stadiamaps.com');
  assert.equal(url.pathname, '/geocoding/v2/autocomplete');
  assert.equal(url.searchParams.get('api_key'), '***');
  assert.equal(url.searchParams.get('text'), 'braga');
  assert.equal(url.searchParams.get('size'), '5');
  assert.equal(url.searchParams.get('autocomplete'), 'true');
  assert.equal(url.searchParams.get('lang'), 'id');
  assert.deepEqual(results, [
    {
      providerRef: 'stadia/loc-1',
      name: 'Jalan Braga',
      category: 'street',
      location: { lat: -6.2012, lng: 106.8123 },
    },
  ]);
});

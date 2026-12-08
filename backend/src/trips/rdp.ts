export type LatLng = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_000;

function metersBetween(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Perpendicular distance from p to segment a-b, using an equirectangular projection. */
function perpendicularDistanceM(p: LatLng, a: LatLng, b: LatLng): number {
  const latScale = Math.cos((a.lat * Math.PI) / 180);
  const px = p.lng * latScale;
  const py = p.lat;
  const ax = a.lng * latScale;
  const ay = a.lat;
  const bx = b.lng * latScale;
  const by = b.lat;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return metersBetween(p, a);
  let t = ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const projLng = (ax + t * dx) / latScale;
  const projLat = ay + t * dy;
  return metersBetween(p, { lat: projLat, lng: projLng });
}

/**
 * Ramer-Douglas-Peucker track simplification. Drops points whose detour from the
 * segment between the kept neighbours is below epsilonM, so a stored track keeps
 * its shape without every GPS sample.
 */
export function simplifyRdp(points: LatLng[], epsilonM: number): LatLng[] {
  if (points.length <= 2) return points.slice();
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let maxDistance = 0;
    let index = -1;
    for (let i = first + 1; i < last; i += 1) {
      const distance = perpendicularDistanceM(points[i], points[first], points[last]);
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index !== -1 && maxDistance > epsilonM) {
      keep[index] = true;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
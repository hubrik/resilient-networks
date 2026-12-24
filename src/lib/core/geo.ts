// Distances and directions between places, with no map and no signal. GPS
// works without a connection, so these always work. Plain code, tested in Node.

export type Point = { lat: number; lon: number };

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export const valid = (p: Partial<Point> | null | undefined): p is Point =>
  !!p && typeof p.lat === 'number' && typeof p.lon === 'number' && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !Number.isNaN(p.lat + p.lon);

/** Metres along the ground. */
export function distance(a: Point, b: Point): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction from a to b in degrees from true north, 0 to 360. */
export function bearing(a: Point, b: Point): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const direction = (degrees: number) => WORDS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];

export function howFar(m: number): string {
  if (m < 50) return 'here';
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  if (m < 10_000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m / 1000)} km`;
}

/** "12 m north-east": how far something was moved. Null when it is in the same spot. */
export function movedBy(from: Point, to: Point): string | null {
  const m = distance(from, to);
  if (m < 1) return null;
  return `${m < 50 ? `${Math.round(m)} m` : howFar(m)} ${direction(bearing(from, to))}`;
}

/** "49.49, -117.29", "49.49 N 117.29 W", or a map link with the coordinates in it. */
export function parsePoint(text: string): Point | null {
  const s = text.trim();
  const at = s.match(/[@=/](-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (at) return check(+at[1], +at[2]);
  const hemi = s.match(/^(\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])[\s,]+(\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])$/i);
  if (hemi) return check(+hemi[1] * (/s/i.test(hemi[2]) ? -1 : 1), +hemi[3] * (/w/i.test(hemi[4]) ? -1 : 1));
  const plain = s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (plain) return check(+plain[1], +plain[2]);
  return null;
}
const check = (lat: number, lon: number) => (valid({ lat, lon }) ? { lat, lon } : null);

export const showPoint = (p: Point) => `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;

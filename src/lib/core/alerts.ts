// Reading official alerts. Pure functions, so they can be tested with real
// samples. The words of an alert are shown exactly as the agency wrote them.
import { distance, type Point } from './geo.ts';
export type Ring = [number, number][];
export type Alert = {
  id: string;
  source: 'Environment Canada' | 'BC evacuation orders and alerts';
  /** order: leave now. alert: be ready to leave, or a warning. info: everything milder. */
  level: 'order' | 'alert' | 'info';
  title: string;
  agency: string;
  text: string;
  /** When the agency published or last changed it. */
  at: number;
  expires: number | null;
  /** Outer edges and holes of the area it covers, as [longitude, latitude]. */
  area: Ring[];
};
type Geo = { type: string; coordinates: unknown } | null;
type Feature = { id?: string | number; geometry: Geo; properties: Record<string, unknown> };

const round = (n: number) => Math.round(n * 1000) / 1000; // about 100 m, to keep the saved copy small
function rings(g: Geo): Ring[] {
  const polygons = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? (g.coordinates as unknown[]) : [];
  return (polygons as [number, number][][][]).flatMap((p) => p.map((r) => r.map(([x, y]) => [round(x), round(y)] as [number, number])));
}
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const cap = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
/** Throws when the answer is not what was expected: "could not read it" must never look like "no alerts". */
function features(body: unknown): Feature[] {
  const f = (body as { features?: unknown } | null)?.features;
  if (!Array.isArray(f)) throw new Error('unexpected answer');
  return f as Feature[];
}

export function weatherAlerts(body: unknown, now: number): Alert[] {
  return features(body).map((f): Alert => {
    const p = f.properties;
    return {
      id: `wx:${str(p.alert_code)}:${str(f.id)}`, source: 'Environment Canada', level: p.alert_type === 'warning' ? 'alert' : 'info',
      title: cap(str(p.alert_name_en)), agency: 'Environment Canada', text: str(p.alert_text_en),
      at: Date.parse(str(p.publication_datetime)) || 0, expires: Date.parse(str(p.expiration_datetime)) || null, area: rings(f.geometry),
    };
  }).filter((a) => a.title && (!a.expires || a.expires > now));
}
export function evacuations(body: unknown): Alert[] {
  return features(body).map((f): Alert => {
    const p = f.properties;
    const status = str(p.ORDER_ALERT_STATUS);
    return {
      id: `evac:${str(p.EMRG_OAA_SYSID)}:${status}`, source: 'BC evacuation orders and alerts', level: /order/i.test(status) ? 'order' : 'alert',
      title: `Evacuation ${status}: ${str(p.EVENT_NAME)}`, agency: str(p.ISSUING_AGENCY),
      text: [str(p.EVENT_TYPE), str(p.ORDER_ALERT_NAME)].filter(Boolean).join('. '), at: Number(p.DATE_MODIFIED) || Date.parse(str(p.DATE_MODIFIED)) || 0, expires: null, area: rings(f.geometry),
    };
  });
}

/** Whether a place is inside an alert's area. Holes count as outside. */
export function covers(area: Ring[], lat: number, lon: number): boolean {
  let inside = false;
  for (const r of area) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [r[i], r[j]];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Outlines arrive simplified and are rounded, so a spot just outside one may really be inside it.
 * This close to an Evacuation Order counts as in it.
 */
export const EDGE = 500;
/** Metres to the nearest edge of an area. */
export function toEdge(area: Ring[], p: Point): number {
  // Flat ground is close enough over a few hundred metres.
  const wide = Math.cos((p.lat * Math.PI) / 180);
  let near = Infinity;
  for (const r of area) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = [(r[j][0] - p.lon) * wide, r[j][1] - p.lat];
    const [dx, dy] = [(r[i][0] - p.lon) * wide - ax, r[i][1] - p.lat - ay];
    const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    near = Math.min(near, distance(p, { lat: p.lat + ay + along * dy, lon: p.lon + (ax + along * dx) / wide }));
  }
  return near;
}
export type Reach = 'in' | 'edge';
export function reaches(a: Pick<Alert, 'area' | 'level'>, p: Point): Reach | null {
  if (covers(a.area, p.lat, p.lon)) return 'in';
  return a.level === 'order' && toEdge(a.area, p) <= EDGE ? 'edge' : null;
}

/** A saved place of everyday life. `mine` is this person's own home. */
export type Spot = Point & { id: string; name: string; mine: boolean };
export type Hit = { id: string; name: string; mine: boolean; reach: Reach };
/** Where an alert applies to this person: where the phone was last, and the places they saved. */
export type Touch = { here: Reach | null; places: Hit[] };
export const touch = (a: Pick<Alert, 'area' | 'level'>, here: Point | null, spots: Spot[]): Touch => ({
  here: here && reaches(a, here),
  places: spots.flatMap((s) => {
    const reach = reaches(a, s);
    return reach ? [{ id: s.id, name: s.name, mine: s.mine, reach }] : [];
  }),
});
const more = (a: Reach | null | undefined, b: Reach | null): Reach | null => (a === 'in' || b === 'in' ? 'in' : a ?? b);
/** The same alert is sometimes listed once for each of its areas. */
export const together = (a: Touch, b: Touch): Touch => ({
  here: more(a.here, b.here),
  places: [...a.places.map((p) => ({ ...p, reach: more(p.reach, b.places.find((q) => q.id === p.id)?.reach ?? null)! })), ...b.places.filter((q) => !a.places.some((p) => p.id === q.id))],
});
export const touches = (t: Touch) => !!t.here || t.places.length > 0;
export const isEvacuation = (a: Pick<Alert, 'id'>) => a.id.startsWith('evac:');

/**
 * "An Evacuation Order covers your home", or null when it covers nowhere of theirs. `secret` leaves out
 * the names of places, for screens that open without the app lock.
 */
export function coversWhat(a: Pick<Alert, 'id' | 'level'> & Touch, secret = false): string | null {
  const spots = [
    ...(a.here ? [{ name: 'where you are', reach: a.here }] : []),
    ...a.places.map((p) => ({ name: p.mine ? 'your home' : secret ? 'a place you saved' : `“${p.name}”`, reach: p.reach })),
  ];
  const list = (reach: Reach) => [...new Set(spots.filter((s) => s.reach === reach).map((s) => s.name))].join(', ').replace(/, ([^,]*)$/, ' and $1');
  const [inside, edge] = [list('in'), list('edge')];
  if (!inside && !edge) return null;
  const what = !isEvacuation(a) ? 'An official alert' : a.level === 'order' ? 'An Evacuation Order' : 'An Evacuation Alert';
  return `${what} ${[inside && `covers ${inside}`, edge && `is at or very near ${edge}`].filter(Boolean).join(', and ')}`;
}

const RANK = { order: 0, alert: 1, info: 2 };
export const byUrgency = (a: Alert, b: Alert) => RANK[a.level] - RANK[b.level] || b.at - a.at;
/** What applies to this person comes first, then the most urgent, then where they are now. */
export const byConcern = (a: Alert & Touch, b: Alert & Touch) =>
  Number(touches(b)) - Number(touches(a)) || RANK[a.level] - RANK[b.level] || Number(!!b.here) - Number(!!a.here) || byUrgency(a, b);

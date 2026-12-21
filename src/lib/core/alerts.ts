// Reading official alerts. Pure functions, so they can be tested with real
// samples. The words of an alert are shown exactly as the agency wrote them.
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

const RANK = { order: 0, alert: 1, info: 2 };
export const byUrgency = (a: Alert, b: Alert) => RANK[a.level] - RANK[b.level] || b.at - a.at;

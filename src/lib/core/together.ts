// Practice drills across phones, and how ready a group is. Pure functions.
export type DrillData = {
  /** On a drill: the scenario, which moment it is at, and whether it is over. */
  scenario: string; moment: number; started: number; ended: boolean;
  /** On an answer or a note: which drill it belongs to. */
  drill: string; status: 'safe' | 'help';
  good: string; hard: string; change: string;
  pct: number;
};
type Row = { id: string; group_id: string; kind: string; owner: string; at: number; data: Partial<DrillData> };
const LASTS = 6 * 3600_000; // a drill nobody ended must not linger

/** The practice running in a group now, if any. */
export const openDrill = <T extends Row>(items: T[], group: string, now: number): T | undefined =>
  items.filter((i) => i.kind === 'drill' && i.group_id === group && !i.data.ended && (i.data.started ?? 0) > now - LASTS && (i.data.started ?? 0) < now + 300_000)
    .sort((a, b) => b.data.started! - a.data.started!)[0];

/** Each person's newest practice answer. An empty key is this phone's owner. */
export function drillAnswers(items: Row[], drill: string): Record<string, 'safe' | 'help'> {
  const out: Record<string, 'safe' | 'help'> = {};
  for (const i of items.filter((x) => x.kind === 'drillin' && x.data.drill === drill).sort((a, b) => a.at - b.at))
    if (i.data.status === 'safe' || i.data.status === 'help') out[i.owner] = i.data.status;
  return out;
}

export const READY_MIN = 3;
/** To the nearest 10, so small changes are not news. */
export const roundReady = (share: number) => Math.round(Math.min(1, Math.max(0, share)) * 10) * 10;
/** The group's average, only once enough people count that it is not about one person. */
export function groupReady(items: Row[]): { people: number; pct: number | null } {
  const by = new Map<string, number>();
  for (const i of items.filter((x) => x.kind === 'ready').sort((a, b) => a.at - b.at)) if (Number.isFinite(i.data.pct)) by.set(i.owner, Math.min(100, Math.max(0, i.data.pct!)));
  const all = [...by.values()];
  return { people: all.length, pct: all.length < READY_MIN ? null : Math.round(all.reduce((a, b) => a + b, 0) / all.length) };
}

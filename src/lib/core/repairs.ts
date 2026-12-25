// Things that need repair. The flag is part of the thing itself, so it reaches a group with it. Pure.

/** Lists whose things can be flagged, and a repair of something that is in no list, which stays on this phone. */
export const REPAIR_KINDS = ['home', 'kit', 'repair', 'skill', 'pantry'] as const;
export type RepairKind = (typeof REPAIR_KINDS)[number];

export type Repair = { why: string; at: number };
type Thing = { id: string; group_id: string; kind: string; owner: string; data: Record<string, unknown> };

/** What needs fixing, or null. It may come from another phone, so it is checked. */
export function repairOf(data: Record<string, unknown>): Repair | null {
  const r = data.repair as Partial<Repair> | null | undefined;
  if (!r || typeof r !== 'object') return null;
  return { why: typeof r.why === 'string' ? r.why.slice(0, 200) : '', at: Number.isFinite(r.at) ? r.at! : 0 };
}

export const flag = <T extends Record<string, unknown>>(data: T, why: string, at: number) => ({ ...data, repair: { why: why.trim(), at } });
export function unflag(data: Record<string, unknown>) {
  const { repair: _, ...rest } = data;
  return rest;
}

/** The same rule as every phone in the group checks: a pantry is everyone's, a tool is its owner's. */
export const canRepair = (i: Pick<Thing, 'owner' | 'kind'>, uid = '') => !i.owner || i.owner === uid || i.kind === 'pantry';

/** Only what is flagged, waiting longest first. */
export const repairs = <T extends Thing>(items: T[]) =>
  items.flatMap((i) => {
    const repair = repairOf(i.data);
    return repair && (REPAIR_KINDS as readonly string[]).includes(i.kind) ? [{ ...i, repair }] : [];
  }).sort((a, b) => a.repair.at - b.repair.at);

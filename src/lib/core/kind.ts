// What kind of group it is, said next to its name wherever the name stands on its own.
import { SEVERAL } from '../../content/setup.ts';

/** What whoever started it chose, for a query where the group is `g`. A city and a region are saved under one kind, and setup says which. */
export const TYPE = `CASE WHEN g.kind != 'City or region' THEN g.kind ELSE coalesce((SELECT CASE
  WHEN instr(json_extract(s.data, '$.v'), '"${SEVERAL}"') THEN 'Region' WHEN instr(json_extract(s.data, '$.v'), '"One city or town"') THEN 'City' END
  FROM setup s WHERE s.group_id = g.id AND s.key = 'about.area'), g.kind) END`;
export const NAMED = `g.name || ' · ' || ${TYPE}`;

/** Kinds a group can be changed between. They keep the same things private, so nothing anyone agreed to when joining changes. */
const SWAP: Record<string, string> = { Family: 'Extended family', 'Extended family': 'Family' };
export const otherKind = (kind: string): string | undefined => (Object.hasOwn(SWAP, kind) ? SWAP[kind] : undefined);

/** “Logtenberg · Extended family”. This phone's own home has no type. */
export function named(g: { name: string; type?: string }): string;
export function named(g?: { name: string; type?: string } | null): string | undefined;
export function named(g?: { name: string; type?: string } | null) {
  return g ? [g.name, g.type].filter(Boolean).join(' · ') : undefined;
}

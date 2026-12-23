// How one person in My people is shown, on People and in the full list.
import type { FindRow } from '../components/Finder';
import { CIRCLES, type Circle } from '../content/recover';
import type { Person } from '../db';
import type { SharedGroup } from '../db/shared';
import type { Theme } from './theme';
import { when } from './when';

const ORDER = Object.keys(CIRCLES) as Circle[];
export const byCircle = (a: Person, b: Person) => ORDER.indexOf(a.circle) - ORDER.indexOf(b.circle);

/** The last word from someone. */
export const statusLine = (p: Person) =>
  p.status === 'unknown' ? 'No word yet' : `${p.status === 'safe' ? 'Safe' : 'Needs help'}${p.status_at ? `, ${when(p.status_at)}` : ''}`;

export function personRow(p: Person, t: Theme, shared: SharedGroup[] = []): FindRow {
  const groups = shared.filter((g) => g.person === p.id).map((g) => g.name);
  const base = { key: p.id, href: `/person/${p.id}`, title: p.name, find: [p.name, p.role, CIRCLES[p.circle], ...groups].join(' ') } as const;
  if (p.circle === 'resources') return { ...base, detail: p.role };
  const status = statusLine(p);
  return {
    ...base,
    detail: [p.role, p.i_check_on ? 'you check on them' : '', p.no_phone ? 'no smartphone' : '', groups.length > 2 ? `in ${groups.length} groups` : groups.length ? `in ${groups.join(' and ')}` : '', status].filter(Boolean).join(' · '),
    tone: p.status === 'safe' ? t.safeText : p.status === 'help' ? t.redText : undefined,
  };
}

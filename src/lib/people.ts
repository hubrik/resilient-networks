// How one person in My people is shown, on People and in the full list.
import type { FindRow } from '../components/Finder';
import { CIRCLES } from '../content/recover';
import type { Person } from '../db';
import type { SharedGroup } from '../db/shared';
import type { Theme } from './theme';
import { when } from './when';

/** The last word from someone. */
export const statusLine = (p: Person) =>
  p.status === 'unknown' ? 'No word yet' : `${p.status === 'safe' ? 'Safe' : 'Needs help'}${p.status_at ? `, ${when(p.status_at)}` : ''}`;

export function personRow(p: Person, t: Theme, shared: SharedGroup[] = [], src?: string): FindRow {
  const groups = shared.filter((g) => g.person === p.id).map((g) => g.name);
  const base = { key: p.id, href: `/person/${p.id}`, title: p.name, face: { name: p.name, src }, find: [p.name, p.role, CIRCLES[p.circle], ...groups].join(' ') } as const;
  if (p.circle === 'resources') return { ...base, detail: p.role };
  // Nothing heard is the usual case, so the list leaves it to the person's own page.
  const status = p.status === 'unknown' ? '' : statusLine(p);
  return {
    ...base,
    detail: [p.role, p.i_check_on ? 'You check on them' : '', p.no_phone ? 'No smartphone' : '', groups.length > 2 ? `In ${groups.length} groups` : groups.length ? `In ${groups.join(' and ')}` : '', status].filter(Boolean).join(' · '),
    tone: p.status === 'safe' ? t.safeText : p.status === 'help' ? t.redText : undefined,
  };
}

// Shared by the pages for planning, answering and running a meeting.
import { getGroup, getItems, getLive, getUnsent, NO_LIVE, useQuery, type Item } from '../db';
import { decided, meetingOf, rsvps, short, tasksFrom, whoCame, type Meeting } from '../lib/core/meetings.ts';
import { postData, type PostData } from '../lib/core/news.ts';
import type { Engine } from '../lib/core/engine.ts';
import { useWork } from '../lib/todo';
import { useNow } from './LateCard';

export const longDay = (ms: number) => new Date(ms).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export function useMeetings(gid: string) {
  const now = useNow();
  const { group } = useQuery((d) => getGroup(d, gid), { group: null, members: [] }, gid);
  const items = useQuery((d) => getItems(d, gid), [], gid);
  const unsent = useQuery((d) => getUnsent(d, gid), [], gid);
  return { now, group, items, unsent, organizer: group?.role === 'organizer', meetings: items.filter((i) => i.kind === 'meeting').map(meetingOf) };
}

export function useMeeting(gid: string, id: string) {
  const all = useMeetings(gid);
  const w = useWork(gid);
  const live = useQuery((d) => getLive(d, gid), NO_LIVE, gid);
  const m = all.meetings.find((x) => x.id === id);
  const came = whoCame(id, all.items);
  // Everyone who could be ticked off: members, and people without a smartphone.
  const people = [
    ...live.members.filter((x) => x.status === 'active').map((x) => ({ id: x.user_id, name: x.me ? 'You' : x.name || 'A member' })),
    ...live.paper.map((x) => ({ id: x.id, name: x.name })),
  ];
  return {
    ...all, w, m, people, came, nameOf: w.nameOf,
    raw: all.items.find((i) => i.id === id),
    answers: rsvps(id, all.items), decisions: decided(id, all.items), tasks: tasksFrom(id, all.items),
    count: people.filter((p) => came.ids.includes(short(p.id))).length + came.more,
    next: all.meetings.filter((x) => (x.at ?? 0) > all.now && x.id !== id).sort((a, b) => a.at! - b.at!)[0] as Meeting | undefined,
  };
}

/** Puts it in News, which is what reaches people's phones. What News said about this meeting before moves to the older posts. */
export async function tell(engine: Engine, gid: string, items: Item[], m: { id: string; until?: number | null }, title: string, body: string) {
  const now = Date.now();
  for (const i of items) {
    const d = i.data as unknown as PostData;
    if (i.kind === 'notice' && d.meeting === m.id && d.type === 'update' && !(d.until && d.until <= now))
      await engine.saveItem(gid, 'notice', { ...d, posted: d.posted ?? i.at, until: now, pin: false }, i.id);
  }
  await engine.saveItem(gid, 'notice', postData({ title, body, type: 'update', until: m.until ?? null, meeting: m.id }, now) as unknown as Record<string, unknown>);
}

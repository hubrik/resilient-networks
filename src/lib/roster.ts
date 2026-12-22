// How everyone in a group is, worked out once for the group page and the full list.
import { when } from '../components/PersonRow';
import { useNow } from '../components/LateCard';
import type { SQLiteDatabase } from 'expo-sqlite';
import { NO_LIVE, getGroup, getGroups, getLive, useQuery, type Group } from '../db';
import { overdue } from './core/plan.ts';
import { getTimers } from './reminders';

export type Look = 'help' | 'waiting' | 'safe';
export type Line = { id: string; name: string; look: Look; detail: string; paper?: boolean; phone?: string };
const ORDER: Record<Look, number> = { help: 0, waiting: 2, safe: 3 };

type Live = Awaited<ReturnType<typeof getLive>>;

/** Everyone but me, with where each person stands. */
function linesOf(live: Live): Line[] {
  // While everyone is being asked, only answers given since then count.
  const since = live.rollcall?.started_at ?? 0;
  return [
    ...live.members.filter((m) => m.status === 'active' && !m.me && !m.blocked).map((m): Line => {
      const fresh = !!m.at && m.at >= since;
      const look: Look = !fresh ? 'waiting' : m.checkin === 'help' ? 'help' : m.checkin === 'safe' ? 'safe' : 'waiting';
      return { id: m.user_id, name: m.name || 'Member', look, detail: !fresh ? 'No word yet' : `${look === 'help' ? 'Needs help' : look === 'safe' ? 'Safe' : 'Opened Emergency'}, ${when(m.at!)}` };
    }),
    ...live.paper.map((p): Line => {
      const look: Look = p.status === 'unknown' || p.status_at < since ? 'waiting' : p.status;
      return { id: p.id, name: p.name, paper: true, phone: p.phone, look, detail: [look === 'waiting' ? 'No word yet' : `${look === 'help' ? 'Needs help' : 'Safe'}, ${when(p.status_at)}`, p.buddy && `buddy: ${p.buddy}`].filter(Boolean).join(' · ') };
    }),
  ];
}

const STATE: Record<Group['state'], string> = {
  local: 'Only on this phone', joining: 'Joining when connected', pending: 'Waiting for an organizer', active: '', left: 'No longer a member',
};
export type GroupRow = Group & { summary: string; look: Look | null; asking: boolean };

/** Every group with one line on how it is, for the lists on Home and People. */
export async function getGroupRows(db: SQLiteDatabase): Promise<GroupRow[]> {
  return Promise.all((await getGroups(db)).map(async (g) => {
    const plain = { ...g, summary: STATE[g.state] || g.kind, look: null, asking: false };
    if (g.state !== 'active' || (g.broadcast && g.role !== 'organizer')) return plain;
    const live = await getLive(db, g.id);
    const lines = linesOf(live);
    const n = (l: Look) => lines.filter((x) => x.look === l).length;
    const joining = g.role === 'organizer' ? live.members.filter((m) => m.status === 'pending').length : 0;
    const parts = [
      n('help') && `${n('help')} ${n('help') === 1 ? 'needs' : 'need'} help`, n('safe') && `${n('safe')} safe`, n('waiting') && `${n('waiting')} no word yet`,
      joining && `${joining} would like to join`,
    ].filter(Boolean);
    // Like the question itself, this closes after two days.
    const asking = !!live.rollcall && live.rollcall.started_at > Date.now() - 2 * 86400_000;
    return { ...plain, summary: parts.join(', ') || 'Just you so far', look: n('help') ? 'help' as const : null, asking };
  }));
}

export function useRoster(id: string) {
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const live = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const timers = Object.fromEntries(useQuery(getTimers, []).filter((x) => x.group_id === id).map((x) => [x.user_id, x]));
  const now = useNow();
  const late = Object.fromEntries(Object.entries(timers).filter(([, x]) => overdue(x, x.safeAt, now)));
  const organizer = group?.role === 'organizer' && group.state === 'active';
  const active = live.members.filter((m) => m.status === 'active');
  const rank = (l: Line) => (l.look !== 'help' && late[l.id] ? 1 : ORDER[l.look]);
  const lines = linesOf(live).sort((a, b) => rank(a) - rank(b));
  return {
    group, live, organizer, active, lines, timers, late, now,
    pending: live.members.filter((m) => m.status === 'pending'),
    count: (l: Look) => lines.filter((x) => x.look === l).length,
    /** In the widest groups only organizers see check-ins. */
    hidden: !!group?.broadcast && !organizer,
  };
}

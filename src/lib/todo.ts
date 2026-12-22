// A group's to-do list: tasks people added, and setup tasks that someone took on or that have a date.
import type { SQLiteDatabase } from 'expo-sqlite';
import { setupOf } from '../content/setup';
import { NO_WORK, getGroup, getGroups, getWork, useQuery, type Group, type GroupWork } from '../db';
import { useNow } from '../components/LateCard';
import { postOf } from './core/news.ts';
import { fitting, setupRef, stepProgress, taskState, type TaskState } from './core/setup.ts';

export type Todo = TaskState & {
  ref: string; title: string; group: string;
  /** A setup task, with the step it is in. Otherwise something people added. */
  setup?: { step: string; key: string };
  mine: boolean;
  /** It comes from a post in News. */
  post?: boolean;
};

export function todosOf(g: Group, w: GroupWork, now: number): Todo[] {
  const isMe = (u?: string) => u !== undefined && (!u || u === w.uid);
  const todo = (s: TaskState, x: Pick<Todo, 'ref' | 'title' | 'setup'>): Todo => ({ ...s, ...x, group: g.id, mine: (!!s.who && isMe(s.who)) || s.offers.some(isMe) });
  return [
    ...(setupOf(g, w.rows)?.steps ?? []).flatMap((s) => fitting(s, w.rows).map((t) =>
      todo(taskState(w.rows[`${s.id}.${t.key}`] ?? {}, setupRef(s.id, t.key), w.replies, now, t, w.facts), { ref: setupRef(s.id, t.key), title: t.label, setup: { step: s.id, key: t.key } })))
      .filter((x) => !x.skipped && (x.who || x.due || x.offers.length)),
    // Someone offered to help with a post: that is now a job with a name on it.
    ...w.asks.map((i) => ({ i, s: taskState(i.data, i.id, w.replies, now) })).filter(({ s }) => s.offers.length || s.done || s.who)
      .map(({ i, s }) => ({ ...todo(s, { ref: i.id, title: postOf(i as never).title || i.data.what.slice(0, 100) }), post: true })),
    ...w.tasks.map((i) => todo(taskState(i.data, i.id, w.replies, now), { ref: i.id, title: i.data.what })),
  ].sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
}

/** What this person took on, in every group. */
export async function getMyTodos(db: SQLiteDatabase): Promise<Todo[]> {
  const now = Date.now();
  const lists = await Promise.all((await getGroups(db)).filter((g) => (g.state === 'active' || g.state === 'local')).map(async (g) => todosOf(g, await getWork(db, g.id), now)));
  return lists.flat().filter((x) => x.mine && !x.done);
}

export function useWork(id: string) {
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const work = useQuery((d) => getWork(d, id), NO_WORK, id);
  const now = useNow();
  const setup = setupOf(group, work.rows);
  const steps = (setup?.steps ?? []).map((step) => ({ step, p: stepProgress(step, work.rows, work.facts, work.replies, now) }));
  return {
    group, work, now, setup, steps,
    done: steps.filter((x) => x.p.complete).length,
    next: steps.find((x) => !x.p.complete),
    todos: group ? todosOf(group, work, now) : [],
    organizer: !!group && (group.state === 'local' || (group.state === 'active' && group.role === 'organizer')),
    nameOf: (u?: string) => (u === undefined ? '' : !u || u === work.uid ? 'You' : u in work.names ? work.names[u] || 'A member' : 'A former member'),
  };
}

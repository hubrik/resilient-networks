// Everything on Home that can wait, as rows for one page behind one row.
import type { Href } from 'expo-router';
import { useQuietAlerts } from '../components/AlertsCard';
import { useNow } from '../components/LateCard';
import type { LinkRow } from '../components/List';
import { short, useFreshPosts } from '../components/Notices';
import { getSetting, getUnanswered, useQuery } from '../db';
import { useAlerts } from './alerts';
import { isEvacuation, touches } from './core/alerts.ts';
import type { MyTimer } from './core/engine.ts';
import { named } from './core/kind.ts';
import { moreLine } from './core/next.ts';
import { getNext } from './next';
import { getGroupRows } from './roster';
import { getMyTodos } from './todo';
import { when } from './when';

/** How many ideas are listed after the one in the large card. */
const IDEAS = 3;

export function useMore() {
  const now = useNow();
  // Null until it is worked out, so that Home never shows one thing and then another.
  const found = useQuery(getNext, null);
  const quiet = useQuietAlerts();
  const news = useFreshPosts().filter(({ p }) => p.type !== 'urgent');
  const groups = useQuery(getGroupRows, []);
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const recovering = useQuery((d) => getSetting(d, 'recovering', false), false);
  const asked = useQuery(getUnanswered, []).length > 0;
  // Told to leave, or to be ready to, here or at a place that matters: getting ready for later can wait.
  const danger = useAlerts().alerts.some((a) => touches(a) && isEvacuation(a));
  const promised = useQuery(getMyTodos, []).filter((x) => x.due && x.due < now + 3 * 86400_000).slice(0, 2);
  const today = new Date(now).setHours(0, 0, 0, 0);

  const timed = !!timer && !timer.done;
  const trip: LinkRow = timed ? { href: '/timer', icon: 'timer-outline', title: 'Timed check-in is on', detail: `Check in by ${when(timer.due)}` }
    : { href: '/timer', icon: 'timer-outline', title: 'Going somewhere?', detail: 'Let your people know when to expect you' };
  const joining = groups.filter((g) => g.joining);
  const forYou: LinkRow[] = [
    ...(quiet?.unsure ? [quiet.row] : []),
    ...news.map(({ i, p }): LinkRow => ({ key: i.id, href: `/post?group=${i.group_id}&id=${i.id}`, icon: 'chatbox-ellipses-outline', title: short(p), detail: `News from ${i.group}` })),
    ...joining.map((g): LinkRow => ({ key: g.id, href: `/everyone?group=${g.id}`, icon: 'person-add-outline', title: g.joining === 1 ? 'Someone would like to join' : `${g.joining} people would like to join`, detail: named(g) })),
    ...promised.map((x): LinkRow => ({ key: x.ref, href: `/todo?group=${x.group}`, icon: 'checkbox-outline', title: x.title, detail: `${x.due! < today ? 'Was due' : 'Due'} ${new Date(x.due!).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}` })),
  ];
  const ready = !recovering && !asked && !danger;
  const [top, ...rest] = found?.list ?? [];
  const worth: LinkRow[] = [
    // A promise with no page of its own waits for its turn in the large card.
    ...(ready ? rest.filter((n) => n.href).slice(0, IDEAS).map((n): LinkRow => ({ key: n.key, href: n.href as Href, icon: `${n.icon}-outline`, title: n.title, detail: n.label })) : []),
    ...(ready && found && !top?.step ? [{ href: '/steps', icon: 'checkmark-circle-outline', title: 'Getting ready', detail: found.stepsDone === found.steps ? `All ${found.steps} steps done` : `${found.stepsDone} of ${found.steps} steps done` } as LinkRow] : []),
    // One that is running stays in view on Home.
    ...(timed ? [] : [trip]),
  ];
  const count = forYou.length + worth.length;
  return {
    found, groups, recovering, ready, forYou, worth,
    running: timed ? trip : null,
    alerts: quiet && !quiet.unsure ? quiet.row : null,
    row: found && { href: '/more', icon: 'file-tray-outline', title: count ? `${count} more ${count === 1 ? 'thing' : 'things'}` : 'More', detail: moreLine({ unsure: !!quiet?.unsure, news: news.length, joining: joining.length, promised: promised.length, ideas: worth.length }) } as LinkRow,
  };
}

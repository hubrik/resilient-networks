// What a group's page shows, sorted into four parts, so that the page itself stays short.
import type { LinkRow } from '../components/List';
import { useNews } from '../components/Notices';
import type { Choice } from '../components/Tile';
import { getItems, getLinks, useQuery } from '../db';
import { inWords, received, sum } from './core/links.ts';
import { sideOf } from './core/plans.ts';
import { useRoster } from './roster';
import { syncConfigured, useEngine } from './sync';
import { useTheme } from './theme';
import { useWork } from './todo';
import { when } from './when';
import { yearlyFor } from './yearly';

export type Part = 'people' | 'news' | 'plans' | 'work';
const ICON = { people: 'people-outline', news: 'chatbox-ellipses-outline', plans: 'map-outline', work: 'construct-outline' } as const;

export function useGroupParts(id: string) {
  const t = useTheme();
  const engine = useEngine();
  const roster = useRoster(id);
  const { group, live, organizer, active, lines, late, pending, count, hidden } = roster;
  const work = useWork(id);
  const news = useNews(id);
  const links = useQuery((d) => getLinks(d, id), [], id);
  const sent = received(useQuery((d) => getItems(d, id, 'total'), [], id), work.now);
  const pets = useQuery((d) => getItems(d, id, 'pet'), [], id).length;
  if (!group) return null;

  const on = group.state === 'active';
  const here = on || group.state === 'local';
  const canInvite = (group.state === 'local' || organizer) && !!engine && syncConfigured();
  const inviteFirst = canInvite && !lines.length && !pending.length;
  const seesPeople = on && !!engine && !hidden;
  const everyone = `/everyone?group=${id}` as const;
  const part = (p: Part | 'needs') => `/group-part?group=${id}&part=${p}` as const;

  // Cannot wait: always in view on the group's page.
  const helping = lines.filter((l) => l.look === 'help');
  const overdue = lines.filter((l) => late[l.id] && l.look !== 'help');
  const urgent: LinkRow[] = !seesPeople ? [] : [
    ...(helping.length ? [{ href: everyone, icon: 'alert-circle', alert: true, title: helping.length === 1 ? `${helping[0].name} needs help` : `${helping.length} people need help`, detail: 'See each person' } as LinkRow] : []),
    ...(overdue.length === 1 ? [{ href: `/overdue?group=${id}&user=${overdue[0].id}`, icon: 'alert-circle', alert: true, title: `${overdue[0].name} has not checked in`, detail: `Planned to by ${when(late[overdue[0].id].due)}` } as LinkRow] : []),
    ...(overdue.length > 1 ? [{ href: everyone, icon: 'alert-circle', alert: true, title: `${overdue.length} people have not checked in`, detail: 'See each person' } as LinkRow] : []),
    ...(live.rollcall ? [{ href: part('people'), icon: 'megaphone-outline', title: 'Asking everyone now', detail: `${count('safe')} safe, ${count('waiting')} no word yet` } as LinkRow] : []),
  ];
  if (on && news.urgent) urgent.push({ href: `/news?group=${id}`, icon: 'alert-circle', alert: true, title: 'Urgent news', detail: news.urgent });

  const yearly = on && organizer ? yearlyFor(group, work.work.rows, work.now) : null;
  const others: LinkRow[] = !seesPeople ? [] : [
    ...(organizer && pending.length ? [{ href: everyone, icon: 'person-add-outline', title: pending.length === 1 ? `${pending[0].name || 'Someone'} would like to join` : `${pending.length} people would like to join`, detail: 'Confirm that you know them' } as LinkRow] : []),
    ...active.filter((m) => m.keys_changed && !m.me && !m.blocked).map((m): LinkRow => ({ key: m.user_id, href: everyone, icon: 'phone-portrait-outline', title: `${m.name || 'Someone'} has a new phone`, detail: 'Check that it is really them' })),
    ...(organizer ? links : []).filter((l) => l.totals && l.larger && l.mine === undefined).map((l): LinkRow => ({ href: `/linked?group=${id}`, icon: 'git-network-outline', title: `Send totals to ${l.larger!.name}?`, detail: 'Another organizer turned this on. Your phone asks you first' })),
    ...(yearly?.due ? [{ key: 'yearly', href: `/yearly?group=${id}`, icon: 'refresh-outline', title: 'Yearly check', detail: 'Ten minutes to see that the plan is still right' } as LinkRow] : []),
  ];

  const todo = work.todos.filter((x) => !x.done);
  const mine = todo.filter((x) => x.mine).length;
  const { setup, next } = work;
  const onlyOrganizer = organizer && active.length > 1 && active.filter((m) => m.role === 'organizer').length === 1;
  const plans = here && !!sideOf(group.kind);
  const rows: Record<Part, LinkRow[]> = {
    people: [
      ...(seesPeople ? [{ href: everyone, icon: 'list-outline', title: 'See everyone', detail: lines.length ? 'How each person is' : 'Add someone without a smartphone' } as LinkRow] : []),
      ...(canInvite && !inviteFirst ? [{ href: `/invite?group=${id}`, icon: 'person-add-outline', title: 'Invite people' } as LinkRow] : []),
      ...(onlyOrganizer && seesPeople ? [{ href: everyone, icon: 'key-outline', title: 'Choose a second organizer', detail: 'You are the only one. Tap a person to choose them' } as LinkRow] : []),
      ...(on && pets ? [{ href: `/pets?group=${id}`, icon: 'paw-outline', title: 'Pets', detail: pets === 1 ? '1 pet, with a photo and who to call' : `${pets} pets, with photos and who to call` } as LinkRow] : []),
    ],
    news: !on ? [] : [
      { href: `/news?group=${id}`, icon: 'chatbox-ellipses-outline', title: 'News', detail: news.summary },
      ...(group.broadcast ? [] : [{ href: `/meetings?group=${id}`, icon: 'calendar-outline', title: 'Meetings', detail: news.meetings } as LinkRow]),
    ],
    plans: [
      ...(plans ? [{ href: `/plans?group=${id}`, icon: 'map-outline', title: 'Plans', detail: 'What to do in a wildfire and more' } as LinkRow] : []),
      ...(here ? [{ href: `/places?group=${id}`, icon: 'location-outline', title: 'Places', detail: 'Where to meet, shelter and water' } as LinkRow] : []),
      ...(group.state !== 'left' ? [{ href: `/practice?group=${id}`, icon: 'flag-outline', title: 'Practice', detail: 'Try a scenario together' } as LinkRow] : []),
    ],
    work: [
      ...(setup && here ? [{ href: `/setup?group=${id}`, icon: 'people-outline', title: setup.title, detail: next ? `${work.done} of ${work.steps.length} steps done` : 'All steps done' } as LinkRow] : []),
      ...(here && (setup || !group.broadcast) ? [{ href: `/todo?group=${id}`, icon: 'checkbox-outline', title: 'To do', detail: mine ? `${mine} for you` : todo.length ? `${todo.length} to do` : 'Share out what needs doing' } as LinkRow] : []),
      ...(on && !group.broadcast ? [{ href: `/board?group=${id}`, icon: 'hand-left-outline', title: 'Skills and supplies', detail: 'Who can help, and what we share' } as LinkRow] : []),
      ...(on && sent.length && !hidden ? [{ href: `/linked?group=${id}`, icon: 'git-network-outline', title: 'Linked groups', detail: inWords(sum(sent)) } as LinkRow] : []),
      ...(on && organizer && engine ? [{ href: `/room?group=${id}`, icon: 'lock-closed-outline', title: 'Organizers’ room', detail: 'Members cannot read it' } as LinkRow] : []),
    ],
  };

  const label: Record<Part, string> = { people: 'People', news: 'News and meetings', plans: plans ? 'Plans and places' : 'Places and practice', work: 'Work together' };
  const n = { help: count('help'), safe: count('safe'), waiting: count('waiting') };
  const look = [n.help && `${n.help} ${n.help === 1 ? 'needs' : 'need'} help`, n.safe && `${n.safe} safe`, n.waiting && `${n.waiting} no word yet`].filter(Boolean).join(', ');
  const note: Record<Part, string> = {
    people: look || 'Just you so far',
    news: news.summary !== 'Nothing new' ? news.summary : news.meetings === 'None planned' ? 'Nothing new' : `Meeting. ${news.meetings}`,
    plans: plans ? 'What to do, and where to go' : 'Where to go, and what to try',
    work: mine ? `${mine} for you to do` : work.organizer && next && setup ? `${work.done} of ${work.steps.length} setup steps done` : todo.length ? `${todo.length} to do` : group.broadcast ? 'Jobs to share out' : 'Jobs, skills and supplies',
  };
  const choices = (['people', 'news', 'plans', 'work'] as const).flatMap((p): (Choice & { part: Part })[] => {
    const [first, more] = rows[p];
    if (!first) return [];
    // A choice that would lead to one thing opens that thing. People also has the numbers.
    if (!more && !(p === 'people' && seesPeople)) return [{ part: p, href: first.href, icon: first.icon!, label: first.title, note: first.detail }];
    return [{ part: p, href: part(p), icon: ICON[p], label: label[p], note: note[p], tone: p === 'people' && n.help ? t.redText : undefined }];
  });

  return { roster, work, news, engine, on, urgent, others, needs: part('needs'), rows, label, choices, inviteFirst, seesPeople };
}

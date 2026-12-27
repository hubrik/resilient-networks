// One meeting: when and where, who is coming, and afterwards what was decided.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { clock, longDay, tell, useMeeting } from '../components/Meeting';
import { Confirm, Page } from '../components/Page';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { addToCalendar } from '../lib/calendar';
import { NEEDS, heads, isOver, meetingData, nextDate, rsvpKind, short, summary, timed, votes, type Going, type MeetingData, type RsvpData } from '../lib/core/meetings.ts';
import { postData } from '../lib/core/news.ts';
import { printMeeting } from '../lib/print';
import { useEngine } from '../lib/sync';
import { named } from '../lib/core/kind.ts';

type X = ReturnType<typeof useMeeting>;

export default function MeetingPage() {
  const { group = '', id = '' } = useLocalSearchParams<{ group?: string; id?: string }>();
  const x = useMeeting(group, id);
  return (
    <Page title="Meeting" sub={named(x.group)}>
      <LockGate>{x.m && x.raw ? <Body gid={group} x={x} /> : <P>This meeting is not here any more.</P>}</LockGate>
    </Page>
  );
}

function Body({ gid, x }: { gid: string; x: X }) {
  const engine = useEngine();
  const [note, setNote] = useState('');
  const [more, setMore] = useState(false);
  const m = x.m!;
  if (!engine) return null;
  const { answers, now, organizer } = x;
  const over = isOver(m, now);
  const near = m.at !== null && m.at < now + 2 * 3600_000;
  const by = (g: Going) => answers.filter((r) => r.going === g).map((r) => `${x.nameOf(r.owner)}${r.n > 1 ? ` +${r.n - 1}` : ''}`).join(', ');
  const save = (patch: Partial<MeetingData>) => engine.saveItem(gid, 'meeting', meetingData({ ...(x.raw!.data as unknown as MeetingData), title: m.title, detail: m.where, ...patch }) as unknown as Record<string, unknown>, m.id);
  const starts = timed(m.parts, m.at ?? 0);
  // Others read this, so it needs this person's name rather than “You”.
  const notes = summary({ decisions: x.decisions.map((d) => d.what), tasks: x.tasks.map((k) => ({ ...k, who: k.who && (x.w.work.names[k.who] || 'A member') })), came: x.count, next: null });

  return (
    <>
      <H size={24}>{m.title}</H>
      {m.off ? <P>Cancelled.{m.why ? ` ${m.why}` : ''}</P>
        : m.at !== null ? <P>{longDay(m.at)}{over ? '. This meeting is over.' : ''}</P> : <P>The date is not decided yet.</P>}
      {!!m.where && <P>{m.where}</P>}
      {x.unsent.includes(m.id) && <P mute size={14}>Waiting to send. It goes when this phone has a connection.</P>}
      {!!m.link && !m.off && !over && <Button label="Join online" ghost onPress={() => void Linking.openURL(m.link!).catch(() => setNote('The link did not open.'))} />}

      {organizer && !m.off && !over && near && <Button label="Run the meeting" onPress={() => router.push(`/run-meeting?group=${gid}&id=${m.id}`)} />}
      {over && !m.off && <After gid={gid} x={x} notes={notes} />}

      {!m.off && !over && (m.at === null ? <Dates gid={gid} x={x} onPick={async (at) => {
        await save({ dates: undefined, when: at });
        await tell(engine, gid, x.items, { id: m.id, until: at }, `Date set: ${m.title}`, `${longDay(at)}${m.where ? `\n${m.where}` : ''}\nOpen Meetings to say if you can come.`);
      }} /> : <Answer key={answers.find((r) => !r.owner)?.id ?? ''} gid={gid} x={x} />)}

      {!m.off && m.at !== null && answers.length > 0 && !over && (
        <Card>
          <H size={17}>{heads(answers)} coming</H>
          {!!by('yes') && <P>{by('yes')}</P>}
          {!!by('maybe') && <P mute>Maybe: {by('maybe')}</P>}
          {!!by('no') && <P mute>Cannot come: {by('no')}</P>}
          {NEEDS.map((n) => ({ ...n, who: answers.filter((r) => r.going !== 'no' && r.needs.includes(n.id)).map((r) => x.nameOf(r.owner)) })).filter((n) => n.who.length)
            .map((n) => <P key={n.id}>{n.label}: {n.who.join(', ')}</P>)}
        </Card>
      )}

      {(!!m.food || !!m.host || !!m.notes) && !over && (
        <P>{[m.host && `${x.nameOf(m.host)} will lead.`, m.notes && `${x.nameOf(m.notes)} will take notes.`, m.food && `Food: ${m.food}.`].filter(Boolean).join(' ')}</P>
      )}
      {(m.parts.length > 0 || !!m.text) && !over && !m.off && (
        <Card>
          <H size={17}>The plan</H>
          {!!m.text && <P>{m.text}</P>}
          {starts.map((p, i) => <P key={i}>{m.at !== null ? `${clock(p.at)}  ` : ''}{p.t}{m.at === null && p.m ? `, ${p.m} min` : ''}</P>)}
        </Card>
      )}

      {!m.off && !over && m.at !== null && <Button label="Add to my calendar" ghost onPress={() => void addToCalendar(m, x.group!.name).catch(() => setNote('That did not work on this phone.'))} />}
      {organizer && (!more ? <Button label="More" ghost onPress={() => setMore(true)} /> : (
        <View style={{ gap: 14 }}>
          {!m.off && !over && !near && <Button label="Run the meeting" ghost onPress={() => router.push(`/run-meeting?group=${gid}&id=${m.id}`)} />}
          {!m.off && !over && <Button label="Change it" ghost onPress={() => router.push(`/plan-meeting?group=${gid}&id=${m.id}`)} />}
          {!m.off && <Button label={over ? 'Print the notes' : 'Print the plan'} ghost onPress={() => void printMeeting(x.group!.name, {
            title: m.title, when: m.at === null ? '' : longDay(m.at), where: m.where, parts: starts.map((p) => ({ at: m.at === null ? '' : clock(p.at), t: p.t, how: p.how })), notes: over ? notes : '',
          }).catch(() => setNote('Printing did not work on this phone.'))} />}
          {!m.off && !over && <Cancel onCancel={async (why) => {
            await save({ off: true, why: why || undefined });
            await tell(engine, gid, x.items, { id: m.id, until: m.when }, `Cancelled: ${m.title}`, `${m.at !== null ? `It was planned for ${longDay(m.at)}.` : ''}${why ? `\n${why}` : ''}`);
          }} />}
          {(m.off || over) && <Confirm label="Remove" sure={`Remove “${m.title}” and its notes for everyone?`} onConfirm={() => {
            for (const i of x.items) if ((i.kind === 'came' || i.kind === 'minute') && i.data.to === m.id) void engine.removeItem(i.id);
            void engine.removeItem(m.id);
          }} />}
        </View>
      ))}
      {!!note && <P>{note}</P>}
    </>
  );
}

/** Saves this person's answer in place of the one before. */
async function answer(engine: NonNullable<ReturnType<typeof useEngine>>, gid: string, x: X, d: RsvpData) {
  // Older versions read one kind of answer as a yes, so a different answer may need to be a new item.
  const mine = x.items.filter((i) => (i.kind === 'reply' || i.kind === 'rsvp') && !i.owner && i.data.to === d.to);
  const kind = rsvpKind(d);
  const same = mine.find((i) => i.kind === kind);
  await engine.saveItem(gid, kind, d as unknown as Record<string, unknown>, same?.id);
  for (const i of mine) if (i.id !== same?.id) await engine.removeItem(i.id);
}

function Answer({ gid, x }: { gid: string; x: X }) {
  const engine = useEngine()!;
  const m = x.m!;
  const mine = x.answers.find((r) => !r.owner);
  const put = (p: Partial<RsvpData>) => void answer(engine, gid, x, { to: m.id, going: mine?.going, n: mine?.n, needs: mine?.needs, brings: mine?.brings, ...p });
  const taken = (b: string) => x.answers.filter((r) => r.owner && r.going === 'yes' && r.brings.includes(b)).map((r) => x.nameOf(r.owner));
  const flip = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((o) => o !== v) : [...l, v]);
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>Can you come?</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']] as const).map(([g, label]) => <Chip key={g} label={label} on={mine?.going === g} onPress={() => put({ going: g })} />)}
      </View>
      {(mine?.going === 'yes' || mine?.going === 'maybe') && (
        <>
          <P>How many of you?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[1, 2, 3, 4, 5, 6].map((n) => <Chip key={n} label={String(n)} on={mine.n === n} onPress={() => put({ n })} />)}
          </View>
          <P>Would something help you come?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NEEDS.map((n) => <Chip key={n.id} label={n.label} on={mine.needs.includes(n.id)} onPress={() => put({ needs: flip(mine.needs, n.id) })} />)}
          </View>
          <P mute size={14}>Everyone in the group can see your answer.</P>
        </>
      )}
      {mine?.going === 'yes' && m.bring.length > 0 && (
        <>
          <P>Can you bring something?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {m.bring.map((b) => <Chip key={b} label={taken(b).length ? `${b} (${taken(b).join(', ')})` : b} on={mine.brings.includes(b)} onPress={() => put({ brings: flip(mine.brings, b) })} />)}
          </View>
        </>
      )}
    </Card>
  );
}

function Dates({ gid, x, onPick }: { gid: string; x: X; onPick: (at: number) => Promise<void> }) {
  const engine = useEngine()!;
  const m = x.m!;
  const mine = x.answers.find((r) => !r.owner)?.dates ?? [];
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>Which dates work for you?</H>
      {votes(m.dates ?? [], x.answers).map(({ date, who }) => (
        <View key={date} style={{ gap: 6 }}>
          <Chip label={longDay(date)} on={mine.includes(date)} onPress={() => void answer(engine, gid, x, { to: m.id, dates: mine.includes(date) ? mine.filter((d) => d !== date) : [...mine, date] })} />
          <P mute size={14}>{who.length ? `Works for ${who.map((u) => (x.nameOf(u) === 'You' ? 'you' : x.nameOf(u))).join(', ')}` : 'No answers yet'}</P>
          {x.organizer && <Confirm label="Choose this date" sure={`Set it for ${longDay(date)}, and tell everyone?`} onConfirm={() => void onPick(date)} />}
        </View>
      ))}
    </Card>
  );
}

function Cancel({ onCancel }: { onCancel: (why: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState('');
  if (!open) return <Button label="Cancel the meeting" ghost onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: 10 }}>
      <Field label="Why? (optional, everyone sees it)" value={why} onChangeText={setWhy} maxLength={200} />
      <Button label="Cancel it and tell everyone" onPress={() => { setOpen(false); void onCancel(why.trim()); }} />
      <Button label="Keep the meeting" ghost onPress={() => setOpen(false)} />
    </Card>
  );
}

/** What came out of it, and the two things left to do: tell people, and set the next date. */
function After({ gid, x, notes }: { gid: string; x: X; notes: string }) {
  const engine = useEngine()!;
  const m = x.m!;
  const [edit, setEdit] = useState<string | null>(null);
  const following = x.meetings.find((o) => o.after === m.id && !o.off);
  const next = following ?? x.next;
  const text = notes && next?.at ? `${notes}\n\nNext meeting: ${longDay(next.at)}` : notes;
  const posted = x.items.some((i) => i.kind === 'notice' && (i.data as { meeting?: string }).meeting === m.id && (i.data.type as string) === 'know');
  const names = x.people.filter((p) => x.came.ids.includes(short(p.id))).map((p) => p.name);
  return (
    <>
      <Card>
        <H size={17}>What came out of it</H>
        <P>{notes || 'Nothing was written down.'}</P>
        {names.length > 0 && <P mute size={14}>There: {names.join(', ')}{x.came.more ? ` and ${x.came.more} more` : ''}</P>}
      </Card>
      {x.organizer && (
        <>
          <Button label="Add to the notes" ghost onPress={() => router.push(`/run-meeting?group=${gid}&id=${m.id}`)} />
          {!!notes && !posted && (edit === null ? (
            <>
              <Button label="Post the summary to News" onPress={() => void engine.saveItem(gid, 'notice', postData({ title: `Summary: ${m.title}`, body: text.slice(0, 1500), type: 'know', meeting: m.id }, Date.now()) as unknown as Record<string, unknown>)} />
              <Button label="Change the words first" ghost onPress={() => setEdit(text)} />
            </>
          ) : (
            <Card style={{ gap: 10 }}>
              <Field label="Summary" value={edit} onChangeText={setEdit} multiline maxLength={1500} style={{ minHeight: 160, textAlignVertical: 'top' }} />
              <Button label="Post it to News" onPress={() => { if (edit.trim()) void engine.saveItem(gid, 'notice', postData({ title: `Summary: ${m.title}`, body: edit, type: 'know', meeting: m.id }, Date.now()) as unknown as Record<string, unknown>); setEdit(null); }} />
              <Button label="Cancel" ghost onPress={() => setEdit(null)} />
            </Card>
          ))}
          {posted && <P mute>The summary is in News.</P>}
          {next?.at ? <P mute>Next: {next.title}, {longDay(next.at)}.</P> : (
            <Button label={m.repeat && m.at ? `Plan the next one, ${new Date(nextDate(m.at, m.repeat, x.now)).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` : 'Set the next date'} ghost onPress={() => router.push(`/plan-meeting?group=${gid}&after=${m.id}`)} />
          )}
        </>
      )}
    </>
  );
}

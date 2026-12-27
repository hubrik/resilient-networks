// Plans a meeting, or changes one. Starts from a kind of meeting, with its plan ready to use.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Choice } from '../components/Choice';
import { DateField } from '../components/DateField';
import { LockGate } from '../components/LockGate';
import { longDay, tell, useMeeting } from '../components/Meeting';
import { close, Page, Toggle } from '../components/Page';
import { Who } from '../components/TaskRow';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { typesFor, type MeetingType } from '../content/meetings';
import { MAX_DATES, REPEATS, length, meetingData, nextDate, safeLink, tooLong, type Meeting, type Part, type Repeat } from '../lib/core/meetings.ts';
import { everyday } from '../lib/core/places.ts';
import { dayAt } from '../lib/core/plan.ts';
import { useEngine } from '../lib/sync';
import { named } from '../lib/core/kind.ts';

type When = { day: number | null; time: number | null };
type Form = {
  type: string; title: string; whens: When[]; where: string; link: string; online: boolean; parts: (Part & { key: number })[];
  host: string | null; notes: string | null; food: string; bring: string; repeat: Repeat | null; after?: string;
};
const DAY = 86400_000;
const keyed = (parts: Part[]) => parts.map((p, i) => ({ ...p, key: i }));
const evening = (now: number) => new Date(now).setHours(19, 0, 0, 0);

const fromType = (t: MeetingType, now: number): Form => ({
  type: t.id, title: t.title, whens: [{ day: null, time: evening(now) }], where: '', link: '', online: !!t.online, parts: keyed(t.parts),
  host: null, notes: null, food: '', bring: (t.bring ?? []).join(', '), repeat: t.repeat ?? null,
});
const fromMeeting = (m: Meeting, whens: number[], more: Partial<Form> = {}): Form => ({
  type: m.type ?? 'own', title: m.title, whens: whens.map((w) => ({ day: w, time: w })), where: m.where, link: m.link ?? '', online: !!m.link,
  // A plan written in an older version is one text. Keep its lines as parts.
  parts: keyed(m.parts.length ? m.parts : m.text.split('\n').filter(Boolean).map((t) => ({ t, m: 0 }))),
  host: m.host ?? null, notes: m.notes ?? null, food: m.food ?? '', bring: m.bring.join(', '), repeat: m.repeat ?? null, after: m.after, ...more,
});

export default function PlanMeeting() {
  const { group = '', id = '', after = '' } = useLocalSearchParams<{ group?: string; id?: string; after?: string }>();
  const x = useMeeting(group, id || after);
  const [type, setType] = useState<MeetingType | null>(null);
  const { m, now } = x;
  const start = id ? m && fromMeeting(m, m.dates?.length ? m.dates : m.when ? [m.when] : [evening(now)])
    : after ? m && fromMeeting(m, [m.when && m.repeat ? nextDate(m.when, m.repeat, now) : evening(now + 7 * DAY)], { after, host: null, notes: null })
      : type && fromType(type, now);
  return (
    <Page title={id ? 'Change a meeting' : 'Plan a meeting'} sub={named(x.group)}>
      <LockGate>
        {!x.organizer ? <P>Organizers plan meetings for this group.</P>
          : start ? <Edit key={type?.id ?? 'edit'} gid={group} x={x} start={start} old={id ? m : undefined} />
            : !id && !after && (
              <>
                <P>What kind of meeting? You can change everything after.</P>
                {typesFor(x.group?.kind ?? '').map((t) => <Choice key={t.id} title={t.label} detail={t.about} onPress={() => setType(t)} />)}
              </>
            )}
      </LockGate>
    </Page>
  );
}

function Edit({ gid, x, start, old }: { gid: string; x: ReturnType<typeof useMeeting>; start: Form; old?: Meeting }) {
  const engine = useEngine();
  const [f, setF] = useState(start);
  const [now] = useState(Date.now);
  const [more, setMore] = useState(false);
  const [plan, setPlan] = useState(!start.parts.length);
  const [say, setSay] = useState(true);
  const [note, setNote] = useState('');
  if (!engine) return null;
  const set = (p: Partial<Form>) => { setF((v) => ({ ...v, ...p })); setNote(''); };
  const setWhen = (n: number, p: Partial<When>) => set({ whens: f.whens.map((w, i) => (i === n ? { ...w, ...p } : w)) });
  const setPart = (key: number, p: Partial<Part>) => set({ parts: f.parts.map((q) => (q.key === key ? { ...q, ...p } : q)) });
  const places = x.items.filter((i) => i.kind === 'place' && i.data.type !== 'hazard' && !everyday(i.data.type)).slice(0, 6);
  const step = x.w.next?.step;

  const save = async () => {
    if (!f.title.trim()) return setNote('Write what it is first.');
    if (f.whens.some((w) => w.day === null || w.time === null)) return setNote('Choose a day and a time.');
    const dates = f.whens.map((w) => dayAt(w.day!, w.time!));
    if (dates.some((d) => d <= Date.now()) && !(old && dates.length === 1 && dates[0] === old.when)) return setNote('That time has passed. Choose a later one.');
    if (f.online && f.link.trim() && !safeLink(f.link)) return setNote('The link should start with https://');
    const data = meetingData({
      title: f.title, when: dates[0], dates: dates.length > 1 ? dates : undefined, detail: f.where.trim(), link: f.online ? safeLink(f.link) || undefined : undefined, type: f.type,
      parts: f.parts.map(({ key: _, ...p }) => p), host: f.host ?? undefined, notes: f.notes ?? undefined, food: f.food.trim() || undefined,
      bring: f.bring.split(/[,\n]/).map((b) => b.trim()).filter(Boolean).slice(0, 20), repeat: f.repeat ?? undefined, after: f.after, ended: old?.ended,
    } as Parameters<typeof meetingData>[0]);
    if (tooLong(data)) return setNote('The plan is too long to send. Shorten some of the notes.');
    const id = await engine.saveItem(gid, 'meeting', data as unknown as Record<string, unknown>, old?.id);
    if (say) {
      const time = dates.length > 1 ? `Which dates work for you? ${dates.map(longDay).join(', or ')}.` : `${longDay(dates[0])}${f.where.trim() ? `\n${f.where.trim()}` : ''}`;
      await tell(engine, gid, x.items, { id, until: Math.max(...dates) }, `${old ? 'Changed' : 'Meeting'}: ${f.title.trim()}`, `${time}\n${old ? 'Please check that you can still come.' : 'Open Meetings to say if you can come.'}`);
    }
    if (old) close(); else router.replace(`/meeting?group=${gid}&id=${id}`);
  };

  return (
    <>
      <Field label="What" value={f.title} onChangeText={(title) => set({ title })} maxLength={100} />
      {f.whens.map((w, n) => (
        <Card key={n} style={{ gap: 10 }}>
          {f.whens.length > 1 && <P>Choice {n + 1}</P>}
          <DateField label="Day" value={w.day} onChange={(day) => setWhen(n, { day })} start={now + DAY} min={now} />
          <DateField label="Time" mode="time" value={w.time} onChange={(time) => setWhen(n, { time })} start={evening(now)} />
          {f.whens.length > 1 && <Button label="Remove this date" ghost onPress={() => set({ whens: f.whens.filter((_, i) => i !== n) })} />}
        </Card>
      ))}
      {f.whens.length > 1 && <P mute size={14}>People say which of these work. Then you pick one.</P>}
      {f.whens.length < MAX_DATES && <Button label={f.whens.length > 1 ? 'Add another date' : 'Let people choose between dates'} ghost onPress={() => set({ whens: [...f.whens, { day: null, time: f.whens[0].time }] })} />}
      <Field label="Where" value={f.where} onChangeText={(where) => set({ where })} maxLength={200} />
      {places.length > 0 && !f.where && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {places.map((p) => <Chip key={p.id} label={p.data.what} on={false} onPress={() => set({ where: p.data.what })} />)}
        </View>
      )}
      <Toggle label="People can join online or by phone" value={f.online} onChange={(online) => set({ online })} />
      {f.online && <Field label="Link (optional)" value={f.link} onChangeText={(link) => set({ link })} maxLength={400} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://" />}

      <H size={17}>The plan{length(f.parts) ? `, ${length(f.parts)} minutes` : ''}</H>
      {!plan ? (
        <>
          {f.parts.map((p) => <P key={p.key}>{p.t}{p.m ? `, ${p.m} min` : ''}</P>)}
          <Button label="Change the plan" ghost onPress={() => setPlan(true)} />
        </>
      ) : (
        <>
          {f.parts.map((p) => (
            <Card key={p.key} style={{ gap: 10 }}>
              <Field label="Part" value={p.t} onChangeText={(t) => setPart(p.key, { t })} maxLength={80} />
              <Field label="Minutes" value={p.m ? String(p.m) : ''} onChangeText={(v) => setPart(p.key, { m: Number(v.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" maxLength={3} />
              <Button label="Remove" ghost onPress={() => set({ parts: f.parts.filter((q) => q.key !== p.key) })} />
            </Card>
          ))}
          {f.parts.length < 15 && <Button label="Add a part" ghost onPress={() => set({ parts: [...f.parts, { t: '', m: 10, key: Math.max(-1, ...f.parts.map((p) => p.key)) + 1 }] })} />}
          {f.parts.length < 15 && step && !f.parts.some((p) => p.t === step.title) && (
            <Button label={`Add your next step: ${step.title}`} ghost onPress={() => set({ parts: [...f.parts, { t: step.title.slice(0, 80), m: 20, how: step.tasks.slice(0, 5).map((k) => k.label).join('. ').slice(0, 200), key: Math.max(-1, ...f.parts.map((p) => p.key)) + 1 }] })} />
          )}
        </>
      )}

      {!more ? <Button label="Food, helpers and repeating" ghost onPress={() => setMore(true)} /> : (
        <>
          <Who w={x.w} label="Who leads it?" value={f.host ?? undefined} onChange={(host) => set({ host })} />
          <Who w={x.w} label="Who takes notes?" value={f.notes ?? undefined} onChange={(notes) => set({ notes })} />
          <Field label="Food (optional)" value={f.food} onChangeText={(food) => set({ food })} maxLength={120} placeholder="e.g. Potluck, or soup from Ana" />
          <Field label="Things to bring, with commas between (optional)" value={f.bring} onChangeText={(bring) => set({ bring })} maxLength={300} placeholder="e.g. Chairs, Extension cord" />
          <P>Does it happen again?</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Just once" on={!f.repeat} onPress={() => set({ repeat: null })} />
            {REPEATS.map((r) => <Chip key={r.id} label={r.label} on={f.repeat === r.id} onPress={() => set({ repeat: r.id })} />)}
          </View>
        </>
      )}
      <Toggle label="Tell everyone in News" hint={old ? 'So nobody goes to the wrong place' : 'So people know, and can answer'} value={say} onChange={setSay} />
      {!!note && <P>{note}</P>}
      <Button label={old ? 'Save the change' : 'Add meeting'} onPress={() => void save()} />
    </>
  );
}

// Shared by the emergency cards, the rescue sheet and the letter.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { getSetting, useQuery } from '../db';
import { isStale } from '../lib/core/card.ts';
import { SHEET_FIELDS, type Shown } from '../lib/core/sheet.ts';
import { enableReminders, remindersPossible } from '../lib/reminders';
import { useTheme } from '../lib/theme';
import { useNow } from './LateCard';
import { Button, Card, Field, H, P } from './ui';

export const day = (ms: number) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
export const checkedOn = (ms: number) => (ms ? `Last checked ${day(ms)}` : 'Not checked yet');

/** Labels above their values, large enough to hold up to someone. */
export function Lines({ rows }: { rows: [label: string, value: string][] }) {
  const t = useTheme();
  if (!rows.length) return null;
  return (
    <Card style={{ gap: 12 }}>
      {rows.map(([label, v]) => (
        <Text key={label} selectable style={{ fontSize: 17, lineHeight: 24, color: t.ink }}><Text style={{ fontSize: 14, color: t.mute }}>{label}{'\n'}</Text>{v}</Text>
      ))}
    </Card>
  );
}

type F<K extends string> = { key: K; label: string; hint?: string; info?: string; max: number; tall?: boolean };
export function Fields<K extends string>({ fields, value, onChange }: { fields: F<K>[]; value: Partial<Record<K, string>>; onChange: (key: K, v: string) => void }) {
  return fields.map((f) => (
    <View key={f.key} style={{ gap: 4 }}>
      <Field label={f.label} value={value[f.key] ?? ''} onChangeText={(v) => onChange(f.key, v)} placeholder={f.hint} maxLength={f.max} multiline={f.tall} wrap={!f.tall && f.max >= 100} />
      {!!f.info && <P mute size={13}>{f.info}</P>}
    </View>
  ));
}

/** Asks again half a year after the last check. */
export function StillRight({ checked, onYes }: { checked: number; onYes: () => void }) {
  const t = useTheme();
  const now = useNow();
  if (!checked || !isStale(checked, now)) return null;
  return (
    <Card style={{ borderLeftWidth: 5, borderLeftColor: t.fire }}>
      <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>Is this still right?</Text>
      <P>You last checked it on {day(checked)}. Read it through, and change what is out of date.</P>
      <Button label="Yes, it is all still right" onPress={onYes} />
    </Card>
  );
}

/** Offered only while reminders are off, so nobody is asked twice. */
export function RemindMe() {
  const db = useSQLiteContext();
  const on = useQuery<boolean>((d) => getSetting(d, 'reminders', false), true);
  const [no, setNo] = useState(false);
  if (on || !remindersPossible) return <P mute size={14}>{on && remindersPossible ? 'You get a reminder twice a year to check it.' : 'Check it twice a year. An old medication list can do harm.'}</P>;
  return (
    <>
      <Button label="Remind me to check it twice a year" icon="notifications-outline" ghost onPress={() => void enableReminders(db).then((ok) => setNo(!ok), () => setNo(true))} />
      {no && <P mute size={14}>Notifications are off for this app in your phone&apos;s settings.</P>}
    </>
  );
}

const Small = ({ data, label, size }: { data?: string; label: string; size: number }) =>
  (data ? <Image source={{ uri: `data:image/jpeg;base64,${data}` }} accessibilityLabel={label} resizeMode="cover" style={{ width: size, height: size, borderRadius: 12 }} /> : null);
const part = (s: Shown, p: 'home' | 'find' | 'tell'): [string, string][] => SHEET_FIELDS.filter((f) => f.part === p && s[f.key]).map((f) => [f.label, s[f.key]!]);

/** A rescue sheet: this person's own as others see it, or one that someone sent. */
export function SheetView({ s }: { s: Shown }) {
  const t = useTheme();
  return (
    <>
      <P mute size={14}>{s.how === 'short' ? 'The short sheet. ' : ''}{checkedOn(s.checked)}.</P>
      {s.partial && <P>Some of this sheet is still on its way. It fills in when this phone next connects.</P>}
      <H size={18}>{s.people.length === 1 ? 'One person lives here' : `${s.people.length} people live here`}</H>
      {s.people.map((p, i) => (
        <Card key={i} style={p.help?.length || p.note ? { borderLeftWidth: 5, borderLeftColor: t.red } : undefined}>
          <Text style={{ fontWeight: '800', fontSize: 18, color: t.ink }}>{p.name || 'No name given'}{p.age ? `, ${p.age}` : ''}</Text>
          {!!p.help?.length && <Text style={{ fontWeight: '700', fontSize: 16, color: t.redText }}>{p.help.join('. ')}</Text>}
          {!!p.note && <P>{p.note}</P>}
          {!!p.sleeps && <P mute>Sleeps: {p.sleeps}</P>}
        </Card>
      ))}
      {s.pets.length > 0 && <H size={18}>Pets</H>}
      {s.pets.map((p, i) => (
        <Card key={i} style={{ flexDirection: 'row', gap: 12 }}>
          <Small data={p.photo} label={`Photo of ${p.name}`} size={88} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{p.name}{p.type ? `, ${p.type.toLowerCase()}` : ''}</Text>
            {!!p.looks && <P size={15}>{p.looks}</P>}
            {!!p.hides && <P size={15}>Hides: {p.hides}</P>}
            {!!p.nature && <P size={15}>With strangers: {p.nature}</P>}
          </View>
        </Card>
      ))}
      {part(s, 'home').length > 0 && <><H size={18}>The home</H><Lines rows={part(s, 'home')} /></>}
      {(!!s.photo || part(s, 'find').length > 0) && <H size={18}>Finding {s.by || 'them'}</H>}
      <Small data={s.photo} label={`Photo of ${s.by || 'the person'}`} size={220} />
      <Lines rows={part(s, 'find')} />
      {part(s, 'tell').length > 0 && <><H size={18}>Who to tell</H><Lines rows={part(s, 'tell')} /></>}
    </>
  );
}

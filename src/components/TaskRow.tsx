// One thing a group has to do: a tick, who is doing it, and more behind the dots.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Help } from '../content/steps';
import type { SetupData, TaskState } from '../lib/core/setup.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import type { useWork } from '../lib/todo';
import { DateField } from './DateField';
import { Button, Card, Chip, Field, LinkButton, P } from './ui';

type Work = ReturnType<typeof useWork>;
const MANY = 8;
/** A day, kept as nine in the morning so that its reminder comes at a fair hour. */
const morning = (ms: number) => new Date(ms).setHours(9, 0, 0, 0);
const day = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export function statusLine(s: TaskState, w: Work, sees?: string): string {
  if (s.skipped) return 'Not for us';
  if (s.auto) return sees ?? 'Done';
  if (s.done) return s.by === undefined ? 'Done' : `Done by ${w.nameOf(s.by) === 'You' ? 'you' : w.nameOf(s.by)}`;
  const who = s.who !== undefined ? w.nameOf(s.who) : s.offers.map(w.nameOf).join(' and ');
  const late = !!s.due && s.due < new Date(w.now).setHours(0, 0, 0, 0);
  const by = s.due ? `by ${day(s.due)}${late ? ', now past' : ''}` : '';
  const plan = who ? `${who} will do this ${by}`.trim() : by && `Due ${by}`;
  return [s.stale && 'Time to check this again', plan].filter(Boolean).join('. ');
}

/**
 * `onChange` saves for the group, and only organizers get to use it. Members answer with a reply instead.
 * `children` takes the place of the tick, for tasks that are filled in.
 */
export function TaskRow({ w, taskRef, label, s, help = {}, sees, go, canSkip, filledIn, onChange, more, children }: {
  w: Work; taskRef: string; label: string; s: TaskState; help?: Help; sees?: string; go?: { label: string; href: Href; icon?: keyof typeof Ionicons.glyphMap }; canSkip?: boolean;
  /** Done by writing or choosing something in its step, so it cannot just be ticked here. */
  filledIn?: boolean;
  onChange: (patch: SetupData) => void; more?: ReactNode; children?: ReactNode;
}) {
  const t = useTheme();
  const engine = useEngine();
  const [open, setOpen] = useState(false);
  const over = s.done || s.skipped;
  const status = statusLine(s, w, sees);
  const { uid } = w.work;
  const shared = w.group?.state === 'active';
  // An account id is only known once this phone has connected. Without it, say nothing about who.
  const tick = () => onChange({ v: !s.done, on: Date.now(), by: uid || undefined });
  const canTick = w.organizer && !s.auto && !s.skipped && !filledIn;
  const mine = w.work.replies.filter((r) => r.to === taskRef && (!r.owner || r.owner === uid));
  const said = mine.find((r) => r.done);
  const offered = mine.find((r) => !r.done);
  const answer = (done: boolean) => void engine?.saveItem(w.group!.id, 'reply', { to: taskRef, ...(done ? { done } : {}) });
  const takeBack = async (done: boolean) => {
    for (const id of w.work.replyIds[taskRef]?.[done ? 'done' : 'offer'] ?? []) await engine?.removeItem(id);
  };
  const hasMore = !!help.info || !!help.link || shared || w.organizer;
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: children ? 'flex-start' : 'center', gap: 8 }}>
        {children ? <View style={{ flex: 1 }}>{children}</View> : (
          <Pressable
            onPress={tick} disabled={!canTick}
            accessibilityRole="checkbox" accessibilityState={{ checked: over, disabled: !canTick }} accessibilityLabel={status ? `${label}. ${status}` : label}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
          >
            <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: s.done ? t.safe : t.mute, backgroundColor: s.done ? t.safe : 'transparent' }}>
              {s.done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, color: over ? t.mute : t.ink }}>{label}</Text>
              {!!status && <P mute size={13}>{status}</P>}
            </View>
          </Pressable>
        )}
        {hasMore && (
          <Pressable
            onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={`More about: ${label}`} accessibilityState={{ expanded: open }}
            style={{ width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={open ? 'chevron-up' : 'ellipsis-horizontal'} size={22} color={t.lakeText} />
          </Pressable>
        )}
      </View>
      {children && !!status && <P mute size={13}>{status}</P>}
      {go && !over && (
        <Pressable onPress={() => router.push(go.href)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: 40, opacity: pressed ? 0.6 : 1 })}>
          {go.icon && <Ionicons name={go.icon} size={18} color={t.lakeText} />}
          <Text style={{ color: t.lakeText, fontWeight: '700', fontSize: 16 }}>{go.label}</Text>
          <Ionicons name="chevron-forward" size={18} color={t.lakeText} />
        </Pressable>
      )}
      {open && (
        <View style={{ gap: 12, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}>
          {!!help.info && <P size={15}>{help.info}</P>}
          {help.link && <LinkButton link={help.link} />}
          {w.organizer && !over && (
            <>
              {shared && <Who w={w} value={s.who} onChange={(who) => onChange({ who })} />}
              <DateField label="By when? (optional)" value={s.due ?? null} start={w.now + 7 * 86400_000} min={w.now} optional onChange={(v) => onChange({ due: v === null ? null : morning(v) })} />
            </>
          )}
          {!w.organizer && shared && !over && (
            <>
              <Button label="This is done" onPress={() => answer(true)} />
              {(s.who === undefined || s.who !== uid) && <Button ghost label={offered ? 'Take back “I will do this”' : 'I will do this'} onPress={() => (offered ? void takeBack(false) : answer(false))} />}
            </>
          )}
          {!w.organizer && said && s.done && !s.auto && <Button ghost label="Take back “This is done”" onPress={() => void takeBack(true)} />}
          {canSkip && w.organizer && !s.done && <Button ghost label={s.skipped ? 'We need this after all' : 'Not for us'} onPress={() => { onChange({ skip: !s.skipped }); setOpen(false); }} />}
          {more}
        </View>
      )}
    </Card>
  );
}

/** Who does it. In a large group the organizers come first, and the rest are found by name. */
export function Who({ w, value, onChange, label = 'Who will do this?' }: { w: Work; value?: string; label?: string; onChange: (who: string | null) => void }) {
  const t = useTheme();
  const [find, setFind] = useState('');
  const { names, uid } = w.work;
  const all = Object.keys(names).sort((a, b) => Number(b === uid) - Number(a === uid) || names[a].localeCompare(names[b]));
  const hits = all.filter((u) => w.nameOf(u).toLowerCase().includes(find.trim().toLowerCase())).slice(0, MANY);
  const shown = value && !hits.includes(value) ? [value, ...hits] : hits;
  if (all.length < 2) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
      {all.length > MANY && <Field label="Find someone" value={find} onChangeText={setFind} autoCorrect={false} maxLength={60} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {shown.map((u) => <Chip key={u} label={w.nameOf(u)} on={value === u} onPress={() => onChange(value === u ? null : u)} />)}
      </View>
    </View>
  );
}

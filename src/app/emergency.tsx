// The one-button emergency flow: one calm question at a time, never more than
// 4 answers, ending in a short checklist, the household plan and check-ins.
import * as Speech from 'expo-speech';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, CheckRow, P, useOnline } from '../components/ui';
import { CALM, TREE, type Node } from '../content/tree';
import { getAnswers, getPeople, getSetting, setSetting, useQuery } from '../db';
import { enqueue, pending } from '../lib/outbox';
import { useTheme } from '../lib/theme';

function spoken(n: Node) {
  return n.kind === 'question'
    ? `${n.text} ${n.answers.map((a) => a.label).join('. Or, ')}.`
    : `${n.title}. ${n.steps.join(' ')}`;
}

export default function Emergency() {
  const db = useSQLiteContext();
  const t = useTheme();
  const online = useOnline();
  const params = useLocalSearchParams<{ practice?: string; start?: string }>();
  const practice = params.practice === '1';
  const [path, setPath] = useState<string[]>([params.start && TREE[params.start] ? params.start : 'start']);
  const [note, setNote] = useState('');
  const lowPower = useQuery((d) => getSetting(d, 'lowPower', false), false);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const voice = useQuery((d) => getSetting(d, 'voice', false), false);
  const answers = useQuery(getAnswers, {});
  const people = useQuery(getPeople, []);
  const outbox = useQuery(pending, []);
  const announced = useRef(false);
  const id = path[path.length - 1];
  const node = TREE[id];
  const plan = answers.plan ?? {};
  const routes = answers.routes ?? {};

  // Automatic check-in: tell my people I opened Emergency, with no typing.
  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (practice) return;
    getSetting(db, 'autoCheckin', true).then((on) => {
      if (on) void enqueue(db, 'auto', 'Automatic: I opened Emergency in Resilient Networks. Location shared with my people.');
    });
  }, [db, practice]);

  useEffect(() => {
    if (voice) Speech.speak(spoken(node), { rate: 0.95 });
    return () => {
      void Speech.stop();
    };
  }, [id, voice, node]);

  const go = (to: string) => setPath((p) => [...p, to]);
  const back = () => setPath((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const close = () => {
    void Speech.stop();
    router.back();
  };
  const checkIn = (kind: 'checkin' | 'help') => {
    if (practice) {
      setNote(kind === 'checkin' ? "Practice: your \"I'm safe\" would be sent now." : 'Practice: your help request would be sent now.');
      return;
    }
    const meet = String(plan.meet ?? '');
    void enqueue(db, kind, kind === 'checkin' ? `I'm safe.${meet ? ` Heading to ${meet}.` : ''}` : 'I need help. Sharing my location.');
  };

  const ink = lowPower ? '#ffffff' : t.ink;
  const bigText = { fontSize: 30, lineHeight: 35, fontWeight: '800' as const, color: ink };
  const circle = people.filter((p) => p.circle !== 'resources');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: practice ? t.lake : lowPower ? '#000' : t.red }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
        <HeaderBtn label="Back" onPress={back} hidden={path.length < 2} />
        <Text style={{ flex: 1, color: '#fff', fontSize: 18, fontWeight: '800' }}>{practice ? 'PRACTICE' : 'Emergency'}</Text>
        <HeaderBtn label={voice ? 'Voice on' : 'Voice off'} onPress={() => setSetting(db, 'voice', !voice)} />
        <HeaderBtn label="Close" onPress={close} />
      </View>
      <ScrollView style={{ backgroundColor: lowPower ? '#000' : t.emergencyBg }} contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 48 }}>
        {node.kind === 'question' ? (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700', color: t.safe }}>{path.length === 1 ? CALM.first : CALM.next}</Text>
            <Text accessibilityRole="header" style={bigText}>{node.text}</Text>
            {node.answers.map((a) => (
              <Pressable
                key={a.to + a.label}
                onPress={() => go(a.to)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  minHeight: 68, borderRadius: 18, borderWidth: 3, padding: 18, justifyContent: 'center',
                  borderColor: a.urgent ? t.red : ink, backgroundColor: a.urgent ? t.red : 'transparent',
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <Text style={{ fontSize: 20, fontWeight: '700', color: a.urgent ? '#fff' : ink }}>{a.label}</Text>
              </Pressable>
            ))}
          </>
        ) : (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700', color: t.safe }}>{CALM.action}</Text>
            <Text accessibilityRole="header" style={bigText}>{node.title}</Text>
            {node.call911 && <Button label="Call 911" color={t.red} onPress={() => Linking.openURL('tel:911')} style={{ minHeight: 72 }} />}
            {node.steps.map((s, i) => (
              <CheckRow key={s} big label={s} checked={!!ticked[`${id}:${i}`]} onToggle={() => setTicked((x) => ({ ...x, [`${id}:${i}`]: !x[`${id}:${i}`] }))} />
            ))}
            {node.showPlan && (
              <View style={{ borderWidth: 2, borderColor: t.line, borderRadius: 16, padding: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
                <PlanItem label="Meet at" value={plan.meet} />
                <PlanItem label="Call" value={plan.contact} />
                <PlanItem label="Route" value={routes.main} />
                <PlanItem label="Or" value={routes.second} />
              </View>
            )}
            {node.links?.map((l) => <Button key={l.to} ghost label={l.label} onPress={() => go(l.to)} />)}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="I'm safe" color={t.safe} onPress={() => checkIn('checkin')} style={{ flex: 1 }} />
              <Button label="I need help" color={t.red} onPress={() => checkIn('help')} style={{ flex: 1 }} />
            </View>
            {!!note && <P>{note}</P>}
            {circle.length > 0 && !practice && (
              <View style={{ backgroundColor: t.bg, borderRadius: 14, padding: 12, gap: 6 }}>
                <Text style={{ fontWeight: '700', color: t.ink }}>Your people</Text>
                {circle.map((p) => (
                  <Text key={p.id} style={{ color: t.ink }}>
                    {p.name}: {p.status === 'safe' ? 'Safe' : p.status === 'help' ? 'Needs help' : 'No word yet'}
                  </Text>
                ))}
              </View>
            )}
            <P mute size={14}>
              {online ? 'Connected. Messages go out straight away.' : 'No connection. Messages wait on this phone and go out as soon as any connection returns.'}
            </P>
            {outbox.slice(0, 3).map((m) => (
              <P key={m.id} mute size={13}>{m.body}: {m.sent_at ? 'sent' : 'waiting'}</P>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function HeaderBtn({ label, onPress, hidden }: { label: string; onPress: () => void; hidden?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={hidden}
      accessibilityRole="button"
      style={{ opacity: hidden ? 0 : 1, minHeight: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#ffffff26', justifyContent: 'center' }}
    >
      <Text style={{ color: '#fff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function PlanItem({ label, value }: { label: string; value: unknown }) {
  const t = useTheme();
  return (
    <View style={{ width: '50%', paddingRight: 8 }}>
      <Text style={{ color: t.mute, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: t.ink, fontWeight: '700' }}>{value ? String(value) : 'Not set yet'}</Text>
    </View>
  );
}

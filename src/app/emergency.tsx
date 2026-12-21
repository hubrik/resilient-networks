// The one-button emergency flow: one calm question at a time, never more than
// 4 answers, ending in a short checklist, the household plan and check-ins.
import * as Speech from 'expo-speech';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { close as leave } from '../components/Page';
import { when } from '../components/PersonRow';
import { Button, CheckRow, P, useOnline } from '../components/ui';
import { CALM, TREE, type Node } from '../content/tree';
import { getAnswers, getPeople, getSetting, reachable, setSetting, useQuery } from '../db';
import { useBluetoothWhileOpen } from '../lib/bluetooth';
import { enqueue, pending } from '../lib/outbox';
import { textKeyContacts, type TextResult } from '../lib/sms';
import { AlwaysDark, useTheme } from '../lib/theme';
import { useEmergencyOpen, useLocationSharing } from '../lib/whereabouts';
import { CardView, EMPTY_CARD } from './card';

function spoken(n: Node) {
  return n.kind === 'question'
    ? `${n.text} ${n.answers.map((a) => a.label).join('. Or, ')}.`
    : `${n.title}. ${n.steps.join(' ')}`;
}

const TEXTED: Record<TextResult, string> = {
  sent: 'Text sent.',
  cancelled: 'The text was not sent. Your check-in is still saved here.',
  opened: 'If you pressed send, your text is on its way.',
  'no-contacts': 'No key contacts with a phone number yet. You can add them in People.',
  'no-texting': 'This device cannot send texts. Your check-in is saved and goes out when there is a connection.',
};

export default function Emergency() {
  const db = useSQLiteContext();
  const online = useOnline();
  const params = useLocalSearchParams<{ practice?: string; start?: string }>();
  const practice = params.practice === '1';
  const [path, setPath] = useState<string[]>([params.start && TREE[params.start] ? params.start : 'start']);
  const [note, setNote] = useState('');
  const lowPower = useQuery((d) => getSetting(d, 'lowPower', false), false);
  const t = useTheme(lowPower);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const voice = useQuery((d) => getSetting(d, 'voice', false), false);
  const answers = useQuery(getAnswers, {});
  const people = useQuery(getPeople, []);
  const outbox = useQuery(pending, []);
  const reach = useQuery(reachable, 0);
  const [said, setSaid] = useState<'checkin' | 'help' | null>(null);
  useBluetoothWhileOpen(!practice);
  const announced = useRef(false);
  const card = useQuery((d) => getSetting(d, 'card', EMPTY_CARD), EMPTY_CARD);
  const [showCard, setShowCard] = useState(false);
  const place = useLocationSharing();
  useEmergencyOpen(!practice);
  const id = path[path.length - 1];
  const node = TREE[id];
  const plan = answers.plan ?? {};
  const routes = answers.routes ?? {};

  // Automatic check-in: tell my groups I opened Emergency, with no typing.
  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (practice) return;
    getSetting(db, 'autoCheckin', true).then((on) => {
      if (on) void enqueue(db, 'auto', 'Opened Emergency.');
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
    leave();
  };
  const checkIn = (kind: 'checkin' | 'help') => {
    if (practice) {
      setNote(kind === 'checkin' ? "Practice: your \"I'm safe\" would be sent now." : 'Practice: your help request would be sent now.');
      return;
    }
    const body = kind === 'checkin' ? "I'm safe." : 'I need help.';
    void enqueue(db, kind, body).then((n) => {
      // No data connection: a text often still gets through, so open one ready to send.
      if (!online || !reach) void text(kind, n);
      else setNote(`Sending to your groups and connected people. Anyone without the app needs a text.`);
    });
    setSaid(kind);
  };
  const text = async (kind: 'checkin' | 'help', n?: number) => {
    const meet = String(plan.meet ?? '');
    const body = kind === 'checkin' ? `I'm safe.${meet ? ` Heading to ${meet}.` : ''}` : 'I need help.';
    setNote(TEXTED[await textKeyContacts(db, body, n).catch(() => 'no-texting' as const)]);
  };

  const calm = t.safeText;
  const ink = t.ink;
  const bigText = { fontSize: 30, lineHeight: 35, fontWeight: '800' as const, color: ink };
  const circle = people.filter((p) => p.circle !== 'resources');

  return (
    <AlwaysDark value={lowPower}>
    <SafeAreaView style={{ flex: 1, backgroundColor: practice ? t.lake : lowPower ? '#000' : t.red }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
        <HeaderBtn label="Back" onPress={back} hidden={path.length < 2} />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={{ flex: 1, color: '#fff', fontSize: 18, fontWeight: '800' }}>{practice ? 'PRACTICE' : 'Emergency'}</Text>
        <HeaderBtn label={voice ? 'Voice on' : 'Voice off'} onPress={() => setSetting(db, 'voice', !voice)} />
        <HeaderBtn label="Close" onPress={close} />
      </View>
      <ScrollView style={{ backgroundColor: t.emergencyBg }} contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 48 }}>
        {node.kind === 'question' ? (
          <>
            <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 18, fontWeight: '700', color: calm }}>{path.length === 1 ? CALM.first : CALM.next}</Text>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={bigText}>{node.text}</Text>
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
                <Text maxFontSizeMultiplier={2} style={{ fontSize: 20, fontWeight: '700', color: a.urgent ? '#fff' : ink }}>{a.label}</Text>
              </Pressable>
            ))}
          </>
        ) : (
          <>
            <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 18, fontWeight: '700', color: calm }}>{CALM.action}</Text>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={bigText}>{node.title}</Text>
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
            {node.showPlan && !practice && <Button label="Leaving now: open the drive screen" color={t.lake} onPress={() => router.push('/evacuate')} />}
            {card.show && !practice && <Button ghost label={showCard ? 'Hide my medical details' : 'My medical details, for a responder'} onPress={() => setShowCard(!showCard)} />}
            {showCard && <CardView c={card} />}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="I'm safe" color={t.safe} onPress={() => checkIn('checkin')} style={{ flex: 1 }} />
              <Button label="I need help" color={t.red} onPress={() => checkIn('help')} style={{ flex: 1 }} />
            </View>
            {!!note && <P>{note}</P>}
            {!!said && <Button ghost label="Text my key contacts" onPress={() => text(said)} />}
            {circle.length > 0 && !practice && (
              <View style={{ backgroundColor: t.bg, borderRadius: 14, padding: 12, gap: 6 }}>
                <Text style={{ fontWeight: '700', color: t.ink }}>Your people</Text>
                {circle.map((p) => (
                  <Text key={p.id} style={{ color: t.ink }}>
                    {p.name}: {p.status === 'unknown' ? 'No word yet' : `${p.status === 'safe' ? 'Safe' : 'Needs help'}${p.status_at ? `, ${when(p.status_at)}` : ''}`}
                  </Text>
                ))}
              </View>
            )}
            <P mute size={14}>
              {!reach
                ? 'You are not in a shared group yet, so check-ins go by text only.'
                : online
                  ? 'Connected. Check-ins go to your groups and connected people.'
                  : 'No connection. Check-ins wait on this phone and go out when a connection returns, within two days. Try a text too.'}
            </P>
            {!online && reach && !practice && <Button label="No signal: pass it on by phone" ghost onPress={() => router.push('/pass-on')} />}
            <P mute size={14}>{practice ? 'Practice never shares where you are.' : place.active ? `Sharing where you are with ${place.groups} ${place.groups === 1 ? 'group' : 'groups'} until you close this.` : place.groups ? 'Finding where you are, to share with the groups you chose.' : 'Not sharing where you are.'}</P>
            {outbox.slice(0, 3).map((m) => (
              <P key={m.id} mute size={13}>{m.body} {when(m.created_at)}: {m.via === 'expired' ? 'not sent in time' : m.sent_at ? (m.via === 'text' ? 'texted' : 'sent') : reach ? 'waiting' : 'saved here only'}</P>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
    </AlwaysDark>
  );
}

function HeaderBtn({ label, onPress, hidden }: { label: string; onPress: () => void; hidden?: boolean }) {
  if (hidden) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#ffffff26', justifyContent: 'center' }}
    >
      <Text maxFontSizeMultiplier={1.3} style={{ color: '#fff', fontWeight: '700' }}>{label}</Text>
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

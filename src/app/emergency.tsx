// The one-button emergency flow: one calm question at a time, never more than
// 4 answers, ending in a short checklist, the household plan and check-ins.
import * as Speech from 'expo-speech';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { Ask, BarButton, EmergencyScreen, Fact, Head, Panel, Pick, Someone, Status, Step } from '../components/EmergencyKit';
import { close as leave } from '../components/Page';
import { when } from '../lib/when';
import { Button, P, useOnline } from '../components/ui';
import { AID } from '../content/aid';
import { CALM, SOURCES, TREE, type Go, type Node } from '../content/tree';
import { getAnswers, getPeople, getSetting, reachable, setSetting, useQuery } from '../db';
import { useBluetoothWhileOpen } from '../lib/bluetooth';
import { enqueue, pending } from '../lib/outbox';
import { textKeyContacts, type TextResult } from '../lib/sms';
import { useTheme } from '../lib/theme';
import { useEmergencyOpen, useLocationSharing } from '../lib/whereabouts';
import { CardView, EMPTY_CARD } from './card';

function spoken(n: Node) {
  return n.kind === 'question'
    ? `${n.text} ${n.note ? `${n.note} ` : ''}${n.answers.map((a) => a.label).join('. Or, ')}.`
    : `${n.title}. ${n.note ? `${n.note} ` : ''}${n.steps.map((s) => s.text).join(' ')}`;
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

  const go = (to: string) => {
    setNote('');
    setPath((p) => [...p, to]);
  };
  const back = () => {
    setNote('');
    setPath((p) => (p.length > 1 ? p.slice(0, -1) : p));
  };
  const close = () => {
    void Speech.stop();
    leave();
  };
  // The phone asks before it calls, or opens its keypad, so one tap never places a call by itself.
  const call = (tel: string) => {
    if (practice) return setNote('Practice: your phone would call now.');
    Linking.openURL(`tel:${tel}`).catch(() => setNote('This device cannot make calls. Use another phone.'));
  };
  // Pages open on top of this one, so Back returns to the same step with the ticks kept.
  const follow = (x: Go) => {
    void Speech.stop();
    setNote('');
    if ('to' in x) go(x.to);
    else if ('tel' in x) call(x.tel);
    else if ('href' in x) router.push(x.href as Href);
    else if (!online) setNote('That page needs internet. Try again when you have a connection, or ask in person at a reception centre.');
    else Linking.openURL(x.url).catch(() => setNote('That page could not be opened.'));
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

  const circle = people.filter((p) => p.circle !== 'resources');
  const word = { safe: 'Safe', help: 'Needs help', unknown: 'No word yet' };

  return (
    <EmergencyScreen
      id={id} saver={lowPower} practice={practice} title={practice ? 'PRACTICE' : 'Emergency'} icon={practice ? 'school' : 'warning'}
      onBack={path.length > 1 ? back : undefined} onClose={close}
      right={<BarButton icon={voice ? 'volume-high' : 'volume-mute'} label="Voice guidance" on={voice} color={practice ? '#ffffff' : t.ink} onPress={() => setSetting(db, 'voice', !voice)} />}
      footer={node.kind === 'action' && (
        <>
          {!!note && <P size={15}>{note}</P>}
          {!!said && <Button ghost icon="chatbubble-ellipses" label="Text my key contacts" max={1.5} onPress={() => text(said)} />}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="I'm safe" icon="shield-checkmark" color={t.safe} max={1.5} onPress={() => checkIn('checkin')} style={{ flex: 1, minHeight: 60, borderRadius: 20 }} />
            <Button label="I need help" icon="hand-left" color={t.red} max={1.5} onPress={() => checkIn('help')} style={{ flex: 1, minHeight: 60, borderRadius: 20 }} />
          </View>
        </>
      )}
    >
      {node.kind === 'question' ? (
        <>
          <Ask icon={node.icon} calm={path.length === 1 ? CALM.first : CALM.next} text={node.text} note={node.note} />
          {node.answers.map((a) => <Pick key={a.to + a.label} icon={a.icon} label={a.label} urgent={a.urgent} onPress={() => go(a.to)} />)}
        </>
      ) : (
        <>
          <Head icon={node.icon} calm={CALM.action} text={node.title} note={node.note} />
          {node.call911 && <Button big label="Call 911" icon="call" color={t.red} onPress={() => call('911')} style={{ minHeight: 72, borderRadius: 20 }} />}
          <Panel>
            {node.steps.map((s, i) => (
              <Step key={s.text} first={!i} label={s.text} go={s.go && { label: s.go.label, web: 'url' in s.go, onPress: () => follow(s.go!) }} checked={!!ticked[`${id}:${i}`]} onToggle={() => setTicked((x) => ({ ...x, [`${id}:${i}`]: !x[`${id}:${i}`] }))} />
            ))}
          </Panel>
          {node.showPlan && (
            <Panel title="Your plan">
              <Fact first icon="location" label="Meet at" value={plan.meet} />
              <Fact icon="call" label="Call" value={plan.contact} />
              <Fact icon="navigate" label="Route" value={routes.main} />
              <Fact icon="git-branch" label="Or" value={routes.second} />
            </Panel>
          )}
          {node.links?.map((l) => <Pick key={l.to} icon={l.icon} label={l.label} onPress={() => go(l.to)} />)}
          {node.call911 && !online && id !== 'danger' && id !== 'nocall' && <Pick icon="cloud-offline" label="The call will not go through" onPress={() => go('nocall')} />}
          {node.showPlan && !practice && <Button label="Leaving now: open the drive screen" icon="car" color={t.lake2} style={{ minHeight: 60 }} onPress={() => router.push('/evacuate')} />}
          {card.show && !practice && <Button ghost icon="medkit" label={showCard ? 'Hide my medical details' : 'My medical details, for a responder'} onPress={() => setShowCard(!showCard)} />}
          {showCard && <CardView c={card} />}
          {circle.length > 0 && !practice && (
            <Panel title="Your people">
              {circle.map((p, i) => (
                <Someone key={p.id} first={!i} name={p.name} status={p.status}
                  detail={`${word[p.status]}${p.status !== 'unknown' && p.status_at ? `, ${when(p.status_at)}` : ''}`} />
              ))}
            </Panel>
          )}
          <Status icon={online ? 'cloud-done' : 'cloud-offline'}>
            {!reach
              ? 'You are not in a shared group yet, so check-ins go by text only.'
              : online
                ? 'Connected. Check-ins go to your groups and connected people.'
                : 'No connection. Check-ins wait on this phone and go out when a connection returns, within two days. Try a text too.'}
          </Status>
          {!online && reach > 0 && !practice && <Button label="No signal: pass it on by phone" icon="qr-code" ghost onPress={() => router.push('/pass-on')} />}
          {!!node.from && <Status icon="book">{`Based on: ${[...new Set(node.from.map((s) => SOURCES[s].name))].join(', ')}. ${id in AID ? 'Not yet reviewed by a first aid professional. It does not replace training.' : 'Not yet reviewed by emergency professionals. If officials tell you something different, follow them.'}`}</Status>}
          <Status icon="location">{practice ? 'Practice never shares where you are.' : place.active ? `Sharing where you are with ${place.groups} ${place.groups === 1 ? 'group' : 'groups'} until you close this.` : place.groups ? 'Finding where you are, to share with the groups you chose.' : 'Not sharing where you are.'}</Status>
          {outbox.slice(0, 3).map((m) => (
            <Status key={m.id} icon="send">{m.body} {when(m.created_at)}: {m.via === 'expired' ? 'not sent in time' : m.sent_at ? (m.via === 'text' ? 'texted' : 'sent') : reach ? 'waiting' : 'saved here only'}</Status>
          ))}
        </>
      )}
    </EmergencyScreen>
  );
}

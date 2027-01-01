// The one-button emergency flow: one calm question at a time, never more than
// 4 answers, ending in a short checklist, the household plan and check-ins.
import * as Speech from 'expo-speech';
import { router, type Href, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { Ask, BarButton, EmergencyScreen, Fact, Head, Panel, Pick, Someone, Status, Step, Steps } from '../components/EmergencyKit';
import { AlertNow, alertNow, useSecret } from '../components/AlertNow';
import { close as leave } from '../components/Page';
import { statusLine } from '../lib/people';
import { inPlan, PlanJobs, PlanLinks } from '../components/PlanNow';
import { GoTo } from '../components/GoTo';
import { Tell911 } from '../components/Tell911';
import { OrderLine, WhereLine } from '../components/WhereLine';
import { when } from '../lib/when';
import { Button, P, useOnline } from '../components/ui';
import { AID } from '../content/aid';
import { PLAN_SOURCES, planOf } from '../content/plans';
import { asksWhere, versionAt } from '../content/where';
import { CALM, SOURCES, TREE, type Go, type Node } from '../content/tree';
import { getAnswers, getPeople, getSetting, reachable, setSetting, useQuery } from '../db';
import { useAlerts } from '../lib/alerts';
import { useBluetoothWhileOpen } from '../lib/bluetooth';
import { enqueue, pending } from '../lib/outbox';
import { textKeyContacts, type TextResult } from '../lib/sms';
import { useTheme } from '../lib/theme';
import { useEmergencyOpen, useLocationSharing } from '../lib/whereabouts';
import { useWhereTo } from '../lib/goto';
import { useWhere } from '../lib/where';
import type { Company } from '../lib/core/plans.ts';
import type { MedCard } from '../lib/core/card.ts';
import { useOwners } from '../lib/plans';
import { getMyCard, getOtherCards } from '../lib/vital';
import { CardView } from './card';

function spoken(n: Node, jobs: string[]) {
  return n.kind === 'question'
    ? `${n.text} ${n.note ? `${n.note} ` : ''}${n.answers.map((a) => a.label).join('. Or, ')}.`
    : `${n.title}. ${n.note ? `${n.note} ` : ''}${[...n.steps.map((s) => s.text), ...jobs].join(' ')}`;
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
  const [here, setHere] = useState<Company[] | null>(null);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const voice = useQuery((d) => getSetting(d, 'voice', false), false);
  const answers = useQuery(getAnswers, {});
  const people = useQuery(getPeople, []);
  const outbox = useQuery(pending, []);
  const reach = useQuery(reachable, 0);
  const [said, setSaid] = useState<'checkin' | 'help' | null>(null);
  useBluetoothWhileOpen(!practice);
  const announced = useRef(false);
  // Mine, and those of people I care for, when they may be opened from here.
  const cards = useQuery(async (d) => [await getMyCard(d), ...(await getOtherCards(d))].map((c, i) => ({ ...c, mine: !i })).filter((c) => c.show), [] as (MedCard & { mine: boolean })[]);
  const [showCard, setShowCard] = useState(-1);
  const [showWhere, setShowWhere] = useState(false);
  const place = useLocationSharing();
  useEmergencyOpen(!practice);
  const id = path[path.length - 1];
  const node = TREE[id];
  const owners = useOwners();
  const at = useWhere();
  // The steps for someone who is not at home. Null at home, or when nobody knows.
  const version = versionAt(id, at.where);
  const steps = node.kind === 'action' ? version?.steps ?? node.steps : [];
  const title = node.kind === 'action' ? version?.title ?? node.title : '';
  const wildfire = node.kind === 'action' && (id === 'check' || (node.moment?.plan === 'wildfire' && ['smoke', 'alert', 'order'].includes(node.moment.id)));
  // Going home to get ready is the one version where the way out from home still holds.
  const fromHome = !version || (id === 'ready' && at.where === 'close');
  const now = node.kind === 'action' && node.moment && owners ? inPlan(node.moment, owners, version && { drop: version.drop, near: at.where === 'close' }) : null;
  const alerts = useAlerts();
  const official = alertNow(alerts, useSecret());
  const shown = node.kind === 'question' && node.showAlert ? official : null;
  const words = `${shown?.title ? `${practice ? 'This alert is real. ' : ''}${shown.title}. ` : ''}${spoken(node.kind === 'action' ? { ...node, title, steps } : node, now ? now.jobs.slice(0, 5).map((j) => j.text) : [])}`;
  const plan = answers.plan ?? {};
  // Where to go: the same on this screen, on the drive screen and in the text.
  const goTo = useWhereTo(at.spot);
  // In a wildfire or a tsunami people leave the area. In a flood or after an earthquake they first get out, to somewhere close.
  const danger = node.kind === 'action' ? node.moment?.plan ?? '' : '';
  const leaving = id === 'tsunami' || (danger === 'wildfire' && !now?.gather);
  const dest = node.kind === 'action' && (node.showPlan || now?.gather) ? goTo.to(danger, leaving) : null;
  const hoods = now?.gather ? now.groups.flatMap((o) => { const spots = o.side === 'hood' ? goTo.gather(o.id, danger) : ''; return spots ? [{ id: o.id, name: o.name, spots }] : []; }) : [];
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
    if (voice) Speech.speak(words, { rate: 0.95 });
    return () => {
      void Speech.stop();
    };
  }, [id, voice, words]);

  const go = (to: string) => {
    setNote('');
    at.settle();
    setPath((p) => [...p, to]);
  };
  const back = () => {
    setNote('');
    at.settle();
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
    // Only on a screen that sends people there now. Someone getting ready, or away, may not be on the way.
    const heading = dest?.name && (now?.gather || ['order', 'floodGo', 'quakeOut'].includes(id)) && at.where !== 'away' ? ` Heading to ${dest.name}.` : '';
    const body = kind === 'checkin' ? `I'm safe.${heading}` : 'I need help.';
    setNote(TEXTED[await textKeyContacts(db, body, n).catch(() => 'no-texting' as const)]);
  };

  // Where to send help: open on the two screens about calling, one tap away on every other screen
  // with a 911 call on it, so it never pushes first aid steps down.
  const calls = node.kind === 'action' && (node.call911 || steps.some((s) => s.go && 'tel' in s.go && s.go.tel === '911'));
  const where = id === 'danger' ? <Tell911 key={id} /> : id === 'nocall' ? <Tell911 key={id} text practice={practice} /> : calls && (
    <>
      <Button ghost icon="location" label={showWhere ? 'Hide where I am' : 'Where I am, to tell 911'} onPress={() => setShowWhere(!showWhere)} />
      {showWhere && <Tell911 key={id} />}
    </>
  );

  const circle = people.filter((p) => p.circle !== 'resources');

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
          {shown && <AlertNow now={shown} practice={practice} />}
          {node.answers.map((a) => <Pick key={a.to + a.label} icon={a.icon} label={a.label} urgent={a.urgent} onPress={() => go(a.to)} />)}
        </>
      ) : (
        <>
          <Head icon={node.icon} calm={CALM.action} text={title} note={node.note} />
          {node.call911 && <Button big label="Call 911" icon="call" color={t.red} onPress={() => call('911')} style={{ minHeight: 72, borderRadius: 20 }} />}
          {node.call911 && where}
          {wildfire && <OrderLine now={at} alerts={alerts} practice={practice} onOrder={id === 'order' ? undefined : () => go('order')} />}
          {asksWhere(id) && <WhereLine key={id} now={at} quick={id === 'plan:wildfire.here'} />}
          {steps.length > 0 && <Steps>
            {steps.map((s, i) => (
              <Step key={s.text} n={i + 1} label={s.text} go={s.go && { label: s.go.label, web: 'url' in s.go, onPress: () => follow(s.go!) }} checked={!!ticked[`${id}:${s.text}`]} onToggle={() => setTicked((x) => ({ ...x, [`${id}:${s.text}`]: !x[`${id}:${s.text}`] }))} />
            ))}
          </Steps>}
          {now && <PlanJobs key={`${now.plan}.${now.moment}`} now={now} here={here} onHere={setHere} ticked={ticked} meets={now.gather && (hoods.length > 0 || dest?.name || !!dest?.not.length) && (
            <Panel title="Where to gather, if the way is safe">
              {hoods.map((h, i) => <Fact key={h.id} first={!i} icon="flag" label={`Meet ${h.name} at`} value={h.spots} />)}
              {(dest?.name || !!dest?.not.length) && <GoTo first={!hoods.length} to={dest} leaving={leaving} here={at.spot} label="Meet your family at" />}
            </Panel>
          )} onTick={(k) => setTicked((x) => ({ ...x, [k]: !x[k] }))} onGo={follow} />}
          {!node.call911 && where}
          {node.showPlan && (
            <Panel title="Where to go, and who to call">
              <GoTo first to={dest} leaving={leaving} here={at.spot} label="Meet at" />
              <Fact icon="call" label="Call" value={plan.contact} />
              {fromHome && <Fact icon="navigate" label="Route" value={routes.main} />}
              {fromHome && <Fact icon="git-branch" label="Or" value={routes.second} />}
            </Panel>
          )}
          {node.links?.map((l) => <Pick key={l.to} icon={l.icon} label={l.label} urgent={l.urgent} onPress={() => go(l.to)} />)}
          {now && <PlanLinks now={now} />}
          {node.call911 && !online && id !== 'danger' && id !== 'nocall' && <Pick icon="cloud-offline" label="The call will not go through" onPress={() => go('nocall')} />}
          {node.showPlan && !practice && fromHome && <Button label="Leaving now: open the drive screen" icon="car" color={t.lake2} style={{ minHeight: 60 }} onPress={() => router.push(`/evacuate?plan=${danger}&near=${leaving ? '' : 1}`)} />}
          {!practice && cards.map((c, i) => {
            const whose = c.mine ? 'my medical details' : `medical details for ${c.full}`;
            return (
              <View key={i} style={{ gap: 12 }}>
                <Button ghost icon="medkit" label={showCard === i ? `Hide ${whose}` : c.mine ? 'My medical details, for a responder' : `Medical details for ${c.full}`} onPress={() => setShowCard(showCard === i ? -1 : i)} />
                {showCard === i && <CardView c={c} />}
              </View>
            );
          })}
          {circle.length > 0 && !practice && (
            <Panel title="Your people">
              {circle.map((p, i) => (
                <Someone key={p.id} first={!i} name={p.name} status={p.status} onPress={() => router.push(`/person/${p.id}`)} detail={statusLine(p)} />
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
          {!node.from && node.moment && <Status icon="book">{`Based on: ${planOf(node.moment.plan)!.from.map((s) => PLAN_SOURCES[s].name).filter((x, i, all) => all.indexOf(x) === i).join(', ')}. Not yet reviewed by emergency professionals. If officials tell you something different, follow them.`}</Status>}
          <Status icon="location">{practice ? 'Practice never shares where you are.' : place.active ? `Sharing where you are with ${place.groups} ${place.groups === 1 ? 'group' : 'groups'} until you close this.` : place.groups ? 'Finding where you are, to share with the groups you chose.' : 'Not sharing where you are.'}</Status>
          {outbox.slice(0, 3).map((m) => (
            <Status key={m.id} icon="send">{m.body} {when(m.created_at)}: {m.via === 'expired' ? 'not sent in time' : m.sent_at ? (m.via === 'text' ? 'texted' : 'sent') : reach ? 'waiting' : 'saved here only'}</Status>
          ))}
        </>
      )}
    </EmergencyScreen>
  );
}

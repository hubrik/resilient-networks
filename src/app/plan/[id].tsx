// One plan: what a home or a group does in each moment of a scenario. For reading and talking
// over ahead of time, so nothing is ticked here, and no number is one tap from being called.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Basics } from '../../components/Basics';
import { Fold } from '../../components/Fold';
import { Links } from '../../components/List';
import { Page } from '../../components/Page';
import { TaskLink } from '../../components/Task';
import { Card, Chip, H, P } from '../../components/ui';
import { PLAN_SOURCES, planOf, roleOf, type Job, type Moment } from '../../content/plans';
import { TREE, type Go } from '../../content/tree';
import { jobsFor, sidesFor } from '../../lib/core/plans.ts';
import { useOwners, type Owner } from '../../lib/plans';
import { useTheme } from '../../lib/theme';

export default function PlanScreen() {
  const { id, group } = useLocalSearchParams<{ id: string; group?: string }>();
  const plan = planOf(id);
  const owners = useOwners();
  const [who, setWho] = useState(group);
  const [side, setSide] = useState('');
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owners) return <Page title={plan.title}>{null}</Page>;
  const owner = owners.find((o) => o.id === who) ?? owners[0];
  const sides = sidesFor(plan.sides, owner.side);
  const now = sides.find((s) => s.id === side) ?? sides[0];
  return (
    <Page title={plan.title}>
      {owners.length > 1 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Whose plan?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {owners.map((o) => <Chip key={o.id} label={o.name} on={o.id === owner.id} onPress={() => setWho(o.id)} />)}
          </View>
        </View>
      )}
      {sides.length > 1 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Which one?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sides.map((s) => <Chip key={s.id} label={s.title} on={s.id === now.id} onPress={() => setSide(s.id)} />)}
          </View>
          {!!now.about && <P mute>{now.about}</P>}
        </View>
      )}
      <Card>
        <H size={17}>Starter plan</H>
        <P>{owner.side === 'home'
          ? 'Ready to use as it is. Nobody has a set job: whoever is home shares them out, most important first.'
          : 'Ready to use as it is. It names no one, because nobody knows who will be here. Roles are filled when it happens.'}</P>
      </Card>
      <H>What happens when</H>
      {now.moments.map((m) => <MomentFold key={`${owner.id} ${now.id} ${m.id}`} m={m} owner={owner} />)}
      <H>The basics</H>
      <Basics owner={owner} />
      {!!plan.practice && <Links rows={[{ href: owner.id ? `/practice?group=${owner.id}` : '/practice', icon: 'flag-outline', title: 'Practise it', detail: 'Try a scenario, alone or together' }]} />}
      <P mute size={13}>Based on: {[...new Set(plan.from.map((s) => PLAN_SOURCES[s].name))].join(', ')}. Not yet reviewed by emergency professionals. If officials tell you something different, follow them.</P>
    </Page>
  );
}

function MomentFold({ m, owner }: { m: Moment; owner: Owner }) {
  const part = m[owner.side];
  const jobs = jobsFor(part, owner.fit);
  const roles = (part.roles ?? []).flatMap((k) => roleOf(k) ?? []);
  return (
    <Fold title={m.title} detail={m.about} icon={m.icon} urgent={m.urgent}>
      {m.guide?.map((g) => {
        const node = TREE[g];
        return node?.kind === 'action' && (
          <View key={g} style={{ gap: 8 }}>
            <H size={17}>{`Emergency guide: ${node.title}`}</H>
            <Numbered lines={node.steps.map((s) => s.text)} />
          </View>
        );
      })}
      {jobs.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>{owner.side === 'hood' ? 'Everyone' : m.guide ? 'Also at home' : 'At home'}</H>
          {jobs.map((j, i) => <JobLine key={j.key} n={i + 1} job={j} />)}
        </View>
      )}
      {roles.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Roles, most important first</H>
          <P mute size={15}>Few people? Start at the top. One person can hold two.</P>
          {roles.map((r) => (
            <Fold key={r.key} inside title={r.title} detail={[r.about, r.people].join(' · ')}>
              <Numbered lines={r.steps} />
              {!!r.needs && <P mute size={15}>Needs: {r.needs.toLowerCase()}.</P>}
              {r.away && <P mute size={15}>Someone who is away can do this.</P>}
            </Fold>
          ))}
        </View>
      )}
    </Fold>
  );
}

function Line({ n, text }: { n: number; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Text style={{ width: 24, fontSize: 16, lineHeight: 22, fontWeight: '800', color: t.lakeText }}>{n}.</Text>
      <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: t.ink }}>{text}</Text>
    </View>
  );
}
const Numbered = ({ lines }: { lines: string[] }) => <View style={{ gap: 8 }}>{lines.map((x, i) => <Line key={x} n={i + 1} text={x} />)}</View>;

function JobLine({ n, job }: { n: number; job: Job }) {
  const link = opens(job.go);
  return (
    <View>
      <Line n={n} text={job.text} />
      {!!job.why && <View style={{ marginLeft: 34 }}><P mute size={14}>{job.why}</P></View>}
      {link && <TaskLink label={link.label} web={link.web} onPress={link.open} />}
    </View>
  );
}
/** Only pages. A plan is read calmly, often with children nearby, so it never offers to call. */
function opens(go?: Go) {
  if (!go) return null;
  if ('href' in go) return { label: go.label, web: false, open: () => router.push(go.href as Href) };
  if ('url' in go) return { label: go.label, web: true, open: () => void Linking.openURL(go.url).catch(() => {}) };
  return null;
}

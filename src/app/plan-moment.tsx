// One moment of a plan, such as "Order: go now": what a home or a group does then. For reading and
// talking over ahead of time, so nothing is ticked here, and no number is one tap from being called.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Linking, View } from 'react-native';
import { Fold } from '../components/Fold';
import { Page } from '../components/Page';
import { Line, Numbered, whoWrote } from '../components/PlanParts';
import { TaskLink } from '../components/Task';
import { Card, H, P } from '../components/ui';
import { partOf, planOf } from '../content/plans';
import { TREE, type Go } from '../content/tree';
import { named } from '../lib/core/kind.ts';
import { sidesFor, type OurJob } from '../lib/core/plans.ts';
import { ourSide, useOwners } from '../lib/plans';

export default function PlanMoment() {
  // `from` is set by the plan's own page, so that its name under the title goes back to it.
  const { id, group = '', moment, from } = useLocalSearchParams<{ id: string; group?: string; moment: string; from?: string }>();
  const plan = planOf(id);
  const owners = useOwners();
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owners) return <Page title={plan.title}>{null}</Page>;
  const owner = owners.find((o) => o.id === group) ?? owners[0];
  const side = sidesFor(plan.sides, owner.side).find((s) => s.moments.some((x) => x.id === moment));
  const m = side?.moments.find((x) => x.id === moment);
  const link = {
    label: `${plan.title} · ${named(owner)}`, spoken: `Open the ${plan.title} plan of ${named(owner)}`,
    onPress: () => (from === 'plan' ? router.back() : router.push(`/plan/${plan.id}?group=${owner.id}`)),
  };
  if (!side || !m) return <Page title={plan.title} link={link}><P>{`${owner.name} has nothing to do together at this moment.`}</P></Page>;
  const ours = ourSide(plan, side, owner);
  const { shown: jobs, hidden } = ours.jobs(m);
  const roles = ours.rolesAt(m);
  const roleKeys: string[] = partOf(m, owner.side).roles ?? [];
  const out = hidden.length + ours.roles.hidden.filter((r) => r.ours === 'added' || roleKeys.includes(r.key)).length;
  return (
    <Page title={m.title} link={link}>
      <P mute>{m.about}</P>
      {m.guide?.map((g) => {
        const node = TREE[g];
        return node?.kind === 'action' && (
          <View key={g} style={{ gap: 8 }}>
            <H size={17}>{node.title}</H>
            <Card><Numbered lines={node.steps.map((s) => s.text)} /></Card>
          </View>
        );
      })}
      {jobs.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>{owner.side !== 'home' ? 'Everyone' : m.guide ? 'Also at home' : 'At home'}</H>
          <Card>{jobs.map((j, i) => <JobLine key={j.key} n={i + 1} job={j} by={whoWrote(j.ours, owner)} />)}</Card>
        </View>
      )}
      {roles.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Roles, most important first</H>
          <P mute size={15}>Few people? Start at the top. One person can hold two. No role is worth getting hurt: stop if it feels unsafe, and leave at once if officials or the lead say so.</P>
          {roles.map((r) => (
            <Fold key={r.key} title={r.title} detail={[r.about, r.people, whoWrote(r.ours, owner)].filter(Boolean).join(' · ')}>
              <Numbered lines={r.steps} />
              {!!r.gear && <P>{`Equipment: ${r.gear}`}</P>}
              {!!r.needs && <P mute size={15}>Needs: {r.needs.toLowerCase()}.</P>}
              {r.away && <P mute size={15}>Someone who is away can do this.</P>}
            </Fold>
          ))}
        </View>
      )}
      {out > 0 && <P mute size={14}>{`${owner.id ? owner.name : 'You'} left out ${out} from the starter plan.`}</P>}
      <P mute size={13}>Not yet reviewed by emergency professionals. If officials tell you something different, follow them.</P>
    </Page>
  );
}

function JobLine({ n, job, by }: { n: number; job: OurJob; by?: string }) {
  const link = opens(job.go);
  return (
    <View>
      <Line n={n} text={job.text} />
      {!!by && <View style={{ marginLeft: 34 }}><P mute size={14}>{by}</P></View>}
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

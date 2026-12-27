// One plan: what a home or a group does in each moment of a scenario. For reading and talking
// over ahead of time, so nothing is ticked here, and no number is one tap from being called.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Basics } from '../../components/Basics';
import { Fold } from '../../components/Fold';
import { Links } from '../../components/List';
import { Page } from '../../components/Page';
import { Line, Numbered, whoWrote } from '../../components/PlanParts';
import { TaskLink } from '../../components/Task';
import { Button, Card, Chip, H, P } from '../../components/ui';
import { PLAN_SOURCES, partOf, planOf, sourcesOf, type Moment, type PlanScenario, type Side } from '../../content/plans';
import { TREE, type Go } from '../../content/tree';
import { practiceKey, practicesOf } from '../../lib/core/gaps.ts';
import { sidesFor, type OurJob } from '../../lib/core/plans.ts';
import { ourSide, useOwners, type Owner } from '../../lib/plans';
import { useEngine } from '../../lib/sync';
import { named } from '../../lib/core/kind.ts';

export default function PlanScreen() {
  const { id, group, moment } = useLocalSearchParams<{ id: string; group?: string; moment?: string }>();
  const plan = planOf(id);
  const owners = useOwners();
  const [who, setWho] = useState(group);
  const [side, setSide] = useState('');
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owners) return <Page title={plan.title}>{null}</Page>;
  const owner = owners.find((o) => o.id === who) ?? owners[0];
  const sides = sidesFor(plan.sides, owner.side);
  // Someone who came for one moment sees the side it is on.
  const now = sides.find((s) => s.id === side) ?? sides.find((s) => s.moments.some((m) => m.id === moment)) ?? sides[0];
  return (
    <Page title={plan.title}>
      {owners.length > 1 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Whose plan?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {owners.map((o) => <Chip key={o.id} label={named(o)} on={o.id === owner.id} onPress={() => setWho(o.id)} />)}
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
      <Status plan={plan} side={now} owner={owner} />
      <H>What happens when</H>
      {now.moments.map((m) => <MomentFold key={`${owner.id} ${now.id} ${m.id}`} m={m} plan={plan} side={now} owner={owner} start={m.id === moment} />)}
      <H>The basics</H>
      <Basics owner={owner} />
      {practicesOf(plan.id, now.id, owner.side).length > 0 && <Links rows={[{ href: `/practice?plan=${plan.id}&side=${now.id}${owner.id ? `&group=${owner.id}` : ''}`, icon: 'flag-outline', title: 'Practise it', detail: 'With these jobs, and whoever is here' }]} />}
      <P mute size={13}>Based on: {[...new Set(sourcesOf(plan, owner.side).map((s) => PLAN_SOURCES[s].name))].join(', ')}. Not yet reviewed by emergency professionals. If officials tell you something different, follow them.</P>
    </Page>
  );
}

const YEAR = 365 * 86400_000;
/** Whether this is still the starter plan, and the way to change it. */
function Status({ plan, side, owner }: { plan: PlanScenario; side: Side; owner: Owner }) {
  const engine = useEngine();
  const [now] = useState(() => Date.now());
  const at = owner.changedAt[plan.id];
  const home = owner.side === 'home';
  const tried = owner.practised[practiceKey(plan.id, side.id)];
  const day = (ms: number) => new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
  const change = () => router.push(`/change-plan?id=${plan.id}&group=${owner.id}`);
  return (
    <>
      <Card>
        <H size={17}>{at ? (owner.id ? `${owner.name}’s own plan` : 'Your own plan') : 'Starter plan'}</H>
        <P>{home
          ? `${at ? '' : 'Ready to use as it is. '}Nobody has a set job: whoever is home shares them out, most important first.`
          : `${at ? '' : 'Ready to use as it is. '}It names no one, because nobody knows who ${owner.side === 'kin' ? 'can help that day' : 'will be here'}. ${side.moments.some((m) => partOf(m, owner.side).roles) ? 'Roles are' : 'Jobs are'} shared out when it happens.`}</P>
        {!!at && <P mute size={14}>{`Last changed ${day(at)}.${now - at > YEAR ? ' That is over a year ago. Look through it again.' : ''}`}</P>}
        {practicesOf(plan.id, side.id, owner.side).length > 0 && <P mute size={14}>{tried ? `Last practised ${day(tried)}.${at > tried ? ' It has changed since.' : now - tried > YEAR ? ' That is over a year ago. Try it again.' : ''}` : 'Not practised yet.'}</P>}
        {owner.canEdit ? <Button label={at ? 'Change it' : 'Make it ours'} onPress={change} /> : <P mute size={14}>Organizers can change this plan.</P>}
      </Card>
      {owner.waiting.length > 0 && (
        <Card>
          <H size={17}>Share the changes you made at home?</H>
          <P>{`You changed a plan on this phone before it was shared. Add those changes to ${owner.name}, so everyone has them. Nothing they changed is replaced.`}</P>
          <Button label={`Add to ${owner.name}`} onPress={() => void engine?.givePlans(owner.id)} />
        </Card>
      )}
    </>
  );
}

function MomentFold({ m, plan, side, owner, start }: { start: boolean; m: Moment; plan: PlanScenario; side: Side; owner: Owner }) {
  const ours = ourSide(plan, side, owner);
  const { shown: jobs, hidden } = ours.jobs(m);
  const roles = ours.rolesAt(m);
  const roleKeys: string[] = partOf(m, owner.side).roles ?? [];
  const out = [...hidden.map((j) => j.text), ...ours.roles.hidden.filter((r) => r.ours === 'added' || roleKeys.includes(r.key)).map((r) => r.title)].length;
  return (
    <Fold title={m.title} detail={m.about} icon={m.icon} urgent={m.urgent} start={start}>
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
          <H size={17}>{owner.side !== 'home' ? 'Everyone' : m.guide ? 'Also at home' : 'At home'}</H>
          {jobs.map((j, i) => <JobLine key={j.key} n={i + 1} job={j} by={whoWrote(j.ours, owner)} />)}
        </View>
      )}
      {roles.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Roles, most important first</H>
          <P mute size={15}>Few people? Start at the top. One person can hold two. No role is worth getting hurt: stop if it feels unsafe, and leave at once if officials or the lead say so.</P>
          {roles.map((r) => (
            <Fold key={r.key} inside title={r.title} detail={[r.about, r.people, whoWrote(r.ours, owner)].filter(Boolean).join(' · ')}>
              <Numbered lines={r.steps} />
              {!!r.gear && <P>{`Equipment: ${r.gear}`}</P>}
              {!!r.needs && <P mute size={15}>Needs: {r.needs.toLowerCase()}.</P>}
              {r.away && <P mute size={15}>Someone who is away can do this.</P>}
            </Fold>
          ))}
        </View>
      )}
      {out > 0 && <P mute size={14}>{`${owner.id ? owner.name : 'You'} left out ${out} from the starter plan.`}</P>}
    </Fold>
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

// The plan inside the emergency screens: this home's jobs for what is happening now, after the guide's own steps.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { partOf, planOf } from '../content/plans';
import type { Action, Go } from '../content/tree';
import { companyIn, jobsNow, upNext, type Company, type OurJob } from '../lib/core/plans.ts';
import { ourSide, type Owner } from '../lib/plans';
import { Fact, Panel, Step, Steps } from './EmergencyKit';
import { whoWrote } from './PlanParts';
import { Button, Chip, P } from './ui';

const WITH: Record<Company, string> = { children: 'Children', pets: 'Pets', livestock: 'Livestock', help: 'Someone who needs more time' };
export type PlanNowAt = { plan: string; moment: string; title: string; jobs: OurJob[]; /** Who to ask about: the same in every moment, so an answer never hides someone we did not ask about. */ ask: Company[]; home: Owner; /** With roles to fill in this moment. */ groups: Owner[]; /** The fire is here: everyone gathers first, to be counted. */ gather: boolean; /** Jobs for someone at home, when this person is not. */ left: OurJob[] };

/** What this person's home does in this moment. The first home is the one they live in. */
export function inPlan(at: NonNullable<Action['moment']>, owners: Owner[], elsewhere: { drop: string[]; near: boolean } | null): PlanNowAt | null {
  const plan = planOf(at.plan);
  const side = plan?.sides.find((s) => s.id === at.side);
  const m = side?.moments.find((x) => x.id === at.id);
  const home = owners.find((o) => o.side === 'home');
  if (!plan || !side || !m || !home) return null;
  const ours = ourSide(plan, side, home);
  // What people added themselves always stays: nobody but them knows where it can be done.
  const [left, jobs] = [true, false].map((x) => ours.jobs(m).shown.filter((j) => (j.ours !== 'added' && !!elsewhere?.drop.includes(j.key)) === x));
  return {
    plan: plan.id, moment: m.id, home, jobs, left,
    ask: companyIn(side.moments.flatMap((x) => ours.jobs(x).shown)),
    title: `${home.changedAt[plan.id] && home.id ? `${home.name}’s plan` : 'Your plan'}: ${plan.title}`,
    // Only where neighbours have something to do together. At an Order that is over: everyone leaves.
    groups: owners.filter((o) => o.side !== 'home' && partOf(m, o.side).roles),
    gather: plan.id === 'wildfire' && m.id === 'here' && (!elsewhere || elsewhere.near),
  };
}

/** Ticks are kept by job, so a job that comes back in the next moment is still ticked. */
export function PlanJobs({ now, here, onHere: setHere, ticked, onTick, onGo }: { now: PlanNowAt; /** Who is here. Null until someone says. */ here: Company[] | null; onHere: (here: Company[] | null) => void; ticked: Record<string, boolean>; onTick: (key: string) => void; onGo: (go: Go) => void }) {
  const [all, setAll] = useState(false);
  const [others, setOthers] = useState(false);
  const { ask } = now;
  const jobs = jobsNow(now.jobs, here);
  // Asking is only worth it when an answer can change this list.
  const matters = ask.some((c) => jobsNow(now.jobs, []).length < now.jobs.length || jobsNow(now.jobs, [c]).length < now.jobs.length);
  const key = (k: string) => `job:${k}`;
  const shown = all ? jobs : upNext(jobs, (k) => !!ticked[key(k)]);
  const gone = companyIn(now.jobs).filter((c) => c !== 'children' && here && !here.includes(c));
  const pick = (c: Company) => setHere(here?.includes(c) ? here.filter((x) => x !== c) : [...(here ?? []), c]);
  const meets = now.gather ? [...now.groups.filter((o) => o.side === 'hood'), now.home].flatMap((o) => {
    const at = o.basics.find((b) => b.key === 'meet')?.value;
    return at ? [{ id: o.id, label: o.side === 'hood' ? `Meet ${o.name} at` : 'Meet your family at', at }] : [];
  }) : [];
  const left = jobsNow(now.left, here);
  if (!now.jobs.length && !left.length) return null;
  const step = (j: OurJob) => (
    <Step
      key={j.key} label={j.text} by={whoWrote(j.ours, now.home)} checked={!!ticked[key(j.key)]} onToggle={() => onTick(key(j.key))}
      go={j.go && { label: j.go.label, web: 'url' in j.go, onPress: () => onGo(j.go!) }}
    />
  );
  return (
    <>
      <Steps title={now.title}>
        {matters && (
          <View style={{ gap: 8 }}>
            <P mute>Who is with you? You can skip this.</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ask.map((c) => <Chip key={c} label={WITH[c]} on={!!here?.includes(c)} onPress={() => pick(c)} />)}
              <Chip label="Nobody else" on={!!here && !here.length} onPress={() => setHere(here && !here.length ? null : [])} />
            </View>
          </View>
        )}
        {shown.map(step)}
        {shown.length < jobs.length && <Button ghost label={`Then: ${jobs.length - shown.length} more`} onPress={() => setAll(true)} />}
        {gone.length > 0 && <P mute size={14}>{`Not shown, because they are not with you: jobs for ${gone.map((c) => WITH[c].toLowerCase()).join(', ')}.`}</P>}
        {left.length > 0 && !others && <Button ghost label={left.length === 1 ? '1 job for someone at home is not shown' : `${left.length} jobs for someone at home are not shown`} onPress={() => setOthers(true)} />}
      </Steps>
      {others && left.length > 0 && <Steps title="For someone at home">{left.map(step)}</Steps>}
      {meets.length > 0 && <Panel title="Where to gather, if the way is safe">{meets.map((m, i) => <Fact key={m.id} first={!i} icon="location" label={m.label} value={m.at} />)}</Panel>}
    </>
  );
}

/** A way to read what this person’s groups do now. Opening it starts nothing for anyone. */
export function PlanLinks({ now }: { now: PlanNowAt }) {
  const [first, ...rest] = now.groups;
  // One button, however many groups: the page lets them choose whose plan to read.
  return first && <Button ghost icon="people" label={rest.length ? 'What my groups do now' : `What ${first.name} does now`} onPress={() => router.push(`/plan/${now.plan}?group=${first.id}&moment=${now.moment}`)} />;
}

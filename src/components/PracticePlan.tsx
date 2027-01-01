// The real plan inside a practice: the jobs and roles for this moment, ticked as people say they have them.
import { router } from 'expo-router';
import { planOf } from '../content/plans';
import type { Scenario } from '../content/scenarios';
import { leftOver, practiceAt } from '../lib/core/gaps.ts';
import { ourSide, type Owner } from '../lib/plans';
import { Step, Steps } from './EmergencyKit';
import { whoWrote } from './PlanParts';
import { Button, P } from './ui';

type Ticks = Record<string, boolean>;

function planAt(s: Scenario, n: number, owner: Owner) {
  const at = practiceAt(s, n);
  const plan = planOf(s.plan?.id ?? '');
  if (!at || !plan) return null;
  const ours = ourSide(plan, at.side, owner);
  return { plan, moment: at.moment, jobs: ours.jobs(at.moment).shown, roles: ours.rolesAt(at.moment) };
}

/** Nobody is written down by name: a tick only says that someone has it. */
export function PracticePlan({ scenario, n, owner, ticked, onTick }: { scenario: Scenario; n: number; owner: Owner; ticked: Ticks; onTick: (key: string) => void }) {
  const now = planAt(scenario, n, owner);
  if (!now) return null;
  const open = () => router.push(`/plan-moment?id=${now.plan.id}&group=${owner.id}&moment=${now.moment.id}`);
  return (
    <>
      <Steps title={`${owner.id ? `${owner.name}’s plan` : 'Your plan'}: ${now.moment.title}`}>
        <P mute>{owner.side === 'home' ? 'Share these out between whoever is here. Say or act out each one, then tick it. Do not call anyone for real.' : 'Say or act out each one with whoever turned up, then tick it. Do not call anyone for real.'}</P>
        {now.jobs.map((j, i) => <Step key={j.key} n={i + 1} label={j.text} by={whoWrote(j.ours, owner)} checked={!!ticked[`job:${j.key}`]} onToggle={() => onTick(`job:${j.key}`)} />)}
      </Steps>
      {now.roles.length > 0 && (
        <Steps title="Who takes each role?">
          <P mute>Ask from the top, and tick a role when someone says yes. Few people? One person can hold two. Leave the rest empty: that is what you came to find out.</P>
          {now.roles.map((r, i) => <Step key={r.key} n={i + 1} label={r.title} by={r.about} checked={!!ticked[`role:${r.key}`]} onToggle={() => onTick(`role:${r.key}`)} />)}
          <Button ghost label="Read what each role does" onPress={open} />
        </Steps>
      )}
    </>
  );
}

/** What was left when the practice ended, in the plan's own words. */
export function practiceGaps(scenario: Scenario, owner: Owner, ticked: Ticks): { roles: string[]; jobs: string[] } {
  const seen = scenario.moments.flatMap((_m, i) => planAt(scenario, i, owner) ?? []);
  return {
    roles: leftOver(seen.flatMap((x) => x.roles), (k) => !!ticked[`role:${k}`]).map((r) => r.title),
    // One moment at a time, so one they only talked about does not fill the list.
    jobs: [...new Set(seen.flatMap((x) => leftOver(x.jobs, (k) => !!ticked[`job:${k}`]).map((j) => j.text)))],
  };
}

// Getting ready: one person's own steps, in order. `part=home` lists what is for the whole household instead.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { StepList } from '../components/StepList';
import { Button, H, P } from '../components/ui';
import { personal, progress } from '../content/steps';
import { getGroups, setSetting, useQuery } from '../db';
import { getFireRisk, getReady, homeSteps, NOT_READ } from '../lib/ready';
import { LEVELS, levelsOf } from '../lib/core/levels.ts';
import { useRegion } from '../lib/region';

export default function Steps() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  const db = useSQLiteContext();
  const { answers, seen } = useQuery(getReady, NOT_READ);
  const fire = useQuery<boolean | null>(getFireRisk, null);
  const levels = levelsOf(useQuery(getGroups, []));
  const { steps } = useRegion();
  if (part === 'home') return (
    <Page title="Your home">
      <P>For everyone who lives with you. In a Family group you can share these, with “We live together” in its settings.</P>
      <StepList steps={homeSteps(steps, !!fire)} answers={answers} seen={seen} />
      {fire === false && <Button ghost label="Wildfire could reach my home" onPress={() => void setSetting(db, 'homeFire', true)} />}
    </Page>
  );
  const mine = personal(steps);
  const done = mine.filter((s) => progress(s, answers, seen).complete).length;
  return (
    <Page title="Getting ready" sub={`${done} of ${mine.length} steps done`}>
      <StepList steps={mine} answers={answers} seen={seen} />
      <H size={18}>Then the people around you</H>
      <Links rows={LEVELS.map((l) => ({ href: `/level?at=${l.id}`, icon: levels[l.id] === 'in' ? 'checkmark-circle' : `${l.icon}-outline`, title: l.name, detail: { in: 'You have a group', waiting: 'Waiting for an organizer', none: l.title }[levels[l.id]] }))} />
      <Links rows={[{ href: '/steps?part=home', icon: 'home-outline', title: 'Your home', detail: 'Household plan, who is at home and a shared kit list' }]} />
    </Page>
  );
}

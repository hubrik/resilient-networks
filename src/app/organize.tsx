// Bringing a neighbourhood together: a project of seven steps for the person who starts it.
import { Page } from '../components/Page';
import { StepList } from '../components/StepList';
import { P } from '../components/ui';
import { ORGANIZE } from '../content/organize';
import { progress } from '../content/steps';
import { getAnswers, useQuery } from '../db';

export default function Organize() {
  const answers = useQuery(getAnswers, {});
  const done = ORGANIZE.filter((s) => progress(s, answers).complete).length;
  return (
    <Page title="Organize your neighbourhood" sub={`${done} of ${ORGANIZE.length} steps done`}>
      <P>One step at a time: meet, look out for each other, and share skills, food and supplies.</P>
      <StepList steps={ORGANIZE} answers={answers} />
    </Page>
  );
}

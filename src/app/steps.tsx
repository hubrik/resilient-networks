// Getting ready: every step for this region, in order.
import { Page } from '../components/Page';
import { StepList } from '../components/StepList';
import { progress } from '../content/steps';
import { getAnswers, useQuery } from '../db';
import { useRegion } from '../lib/region';

export default function Steps() {
  const answers = useQuery(getAnswers, {});
  const { steps } = useRegion();
  const done = steps.filter((s) => progress(s, answers).complete).length;
  return (
    <Page title="Getting ready" sub={`${done} of ${steps.length} steps done`}>
      <StepList steps={steps} answers={answers} />
    </Page>
  );
}

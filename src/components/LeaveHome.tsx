// An Evacuation Order at home. The phone may not know where the person is, so it says both.
import type { Alert, Touch } from '../lib/core/alerts.ts';
import { P } from './ui';

export function LeaveHome({ a }: { a: Alert & Touch }) {
  if (a.level !== 'order' || !a.places.some((p) => p.mine)) return null;
  return <P>If you are at home, leave now. If you are away, do not go back.</P>;
}

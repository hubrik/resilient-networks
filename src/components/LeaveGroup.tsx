import type { Group } from '../db';
import { useGoHome } from '../lib/nav';
import { useEngine } from '../lib/sync';
import { Confirm } from './Page';

export function LeaveGroup({ group }: { group: Group }) {
  const engine = useEngine();
  const goHome = useGoHome();
  if (!engine) return null;
  const mine = group.state === 'local' || group.state === 'left';
  return (
    <Confirm
      label={mine ? 'Delete from this phone' : 'Leave this group'}
      sure={mine ? 'This removes the group from this phone.' : 'You stop sharing with this group and stop seeing it. You need a new invitation to come back.'}
      onConfirm={async () => {
        await engine.leave(group.id);
        goHome('/people');
      }}
    />
  );
}

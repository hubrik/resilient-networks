// Where this person is compared with home, for the emergency steps. The steps never change under someone's
// finger: a new position is taken up when they move to another screen, or when they say so.
import { useState } from 'react';
import { useQuery } from '../db';
import type { Spot } from './core/alerts.ts';
import { whereAmI, type Where } from './core/where.ts';
import { useHere } from './here';
import { getSpots } from './spots';

export function useWhere() {
  // Only watches when location is already allowed. It never asks for it.
  const { here, within, recent } = useHere();
  const homes = useQuery(getSpots, [] as Spot[]).filter((s) => s.mine);
  const spot = recent ? here : null;
  const now = whereAmI(spot, within, homes);
  const [shown, setShown] = useState<Where | null>(null);
  /** What they said, and what the phone thought at that moment, so it does not ask again until that changes. */
  const [said, setSaid] = useState<{ where: Where; then: Where | null } | null>(null);
  // At home and not known have the same steps, so that one can be taken up at once.
  const where = said?.where ?? shown ?? (now === 'home' ? now : null);
  const moved = !!now && now !== where && (!said || (said.where !== 'road' && now !== said.then));
  return {
    where, bySelf: !!said, spot, homes,
    /** Where the phone thinks they are now, when that is not what the steps are for. */
    moved: moved ? now : null,
    /** Call when the screen changes. */
    settle: () => { if (now) setShown(now); },
    say: (w: Where) => setSaid({ where: w, then: now }),
    follow: () => { setSaid(null); setShown(now); },
  };
}
export type WhereNow = ReturnType<typeof useWhere>;

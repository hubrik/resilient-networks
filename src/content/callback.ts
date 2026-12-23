// What happens when a 911 call drops before anyone answers, by region pack.
// Kept in the app, not in the downloaded packs, because the emergency screens
// must not depend on which version of a pack a phone has.
import type { RegionPack } from './regions.ts';

const CALLBACK: Record<string, string> = {
  // https://rcmp.ca/en/bc/police-services/next-gen-9-1-1, read on 2026-12-23. The page gives
  // two different keys for a call made by accident, so we name only the one for help.
  'ca-bc': 'If the call drops, a recording may ring you from a 604 number. Answer it, and press 1 if you need help.',
};
/** Null where we do not know of one. */
export const callbackFor = (layers: Pick<RegionPack, 'id'>[]) => [...layers].reverse().map((l) => CALLBACK[l.id]).find(Boolean) ?? null;

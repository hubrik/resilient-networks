// The rings around one person: their family, their circles (neighbours, relatives, friends), their town. Getting ready works outward from them.
// Everyone is guided to at least one group in each, and can be in several. Nothing is locked until they are.

export type Level = 'family' | 'near' | 'town';
/** `waiting`: asked to join, and not in yet. */
export type LevelState = 'none' | 'waiting' | 'in';
export type Levels = Record<Level, LevelState>;

export type LevelInfo = {
  id: Level; name: string; icon: 'home' | 'people' | 'business';
  /** Who is in it, in a few words. */
  who: string;
  /** The kinds of group someone can start here, the usual one first. */
  kinds: string[];
  /** Said on Home, and at the top of its page. */
  title: string; why: string;
  /** The first question, before anything is started. */
  ask: string;
  /** Sent to someone who may know. */
  message: string;
  /** The kinds of group that can be listed for others to find. Family, relatives and friends never can. */
  search?: { label: string; hint: string; kinds: string[] };
  none: string;
};

export const LEVELS: LevelInfo[] = [
  {
    id: 'family', name: 'Family', who: 'The people at home, or closest to you', icon: 'home', kinds: ['Family'],
    title: 'Find or start your family group', why: 'The people at home, or closest to you. You share one plan, and see that everyone is okay.',
    ask: 'Does your family already have a group?',
    message: 'I’m getting ready for emergencies with the Resilient Networks app. Does our family already have a group there? If so, please send me an invitation. If not, I’ll start one.',
    none: 'If you live alone, start one with whoever is closest to you.',
  },
  {
    id: 'near', name: 'Circles', who: 'Neighbours, relatives and friends', icon: 'people', kinds: ['Neighbourhood', 'Extended family', 'Friends', 'Community'],
    title: 'Find or start a group in your circles', why: 'The people beyond your home you can count on: neighbours, relatives and friends. Neighbours can often reach you first.',
    ask: 'Do your circles already have a group?',
    message: 'I’m getting ready for emergencies with the Resilient Networks app. Do you have a group there for our neighbourhood, relatives or friends? If so, please send me an invitation. If not, I’d like to start one.',
    search: { label: 'Your neighbourhood, street or town', hint: 'e.g. Cedar Street', kinds: ['Neighbourhood', 'Community'] },
    none: 'Two groups for the same people split them up, so check first.',
  },
  {
    id: 'town', name: 'Town', who: 'Everyone in your town', icon: 'business', kinds: ['City', 'Region'],
    title: 'Find or start your town’s group', why: 'So the whole town hears the same news, and neighbourhoods can help each other.',
    ask: 'Does your town already have a group?',
    message: 'I’m getting ready for emergencies with the Resilient Networks app. Do you know if our town already has a group there? If so, please send me an invitation.',
    search: { label: 'Your town, city or district', hint: 'e.g. Nelson', kinds: ['City', 'Region'] },
    none: 'A town needs only one group. If you start it, ask your town’s emergency program to join you.',
  },
];
export const levelInfo = (id?: string) => LEVELS.find((l) => l.id === id);

/** A city and a region are both saved as “City or region”. Workplaces and connections are in no ring. */
export const levelOf = (kind: string): Level | undefined =>
  kind === 'City or region' ? 'town' : LEVELS.find((l) => l.kinds.includes(kind))?.id;

/** Whether an organizer can let strangers find this kind of group. */
export const canList = (kind: string) => kind === 'City or region' || LEVELS.some((l) => l.search?.kinds.includes(kind));

/** Relatives or friends are enough for the circles ring, but neighbours are the ones who can get there. */
export const hasHood = (groups: { kind: string; state: string }[]) => groups.some((g) => g.state !== 'left' && (g.kind === 'Neighbourhood' || g.kind === 'Community'));

const IN = ['local', 'active'];
export function levelsOf(groups: { kind: string; state: string }[]): Levels {
  const out: Levels = { family: 'none', near: 'none', town: 'none' };
  for (const g of groups) {
    const l = levelOf(g.kind);
    if (!l || g.state === 'left') continue;
    if (IN.includes(g.state)) out[l] = 'in';
    else if (out[l] === 'none') out[l] = 'waiting';
  }
  return out;
}

/** Where someone new goes after one ring: the next one out, then Home. */
export function afterLevel(id: Level): `/level?at=${Level}&welcome=1` | '/' {
  const next = LEVELS[LEVELS.findIndex((l) => l.id === id) + 1];
  return next ? `/level?at=${next.id}&welcome=1` : '/';
}

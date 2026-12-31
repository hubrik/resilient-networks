// The kinds of group someone can start: what each is for, and how private it starts out.
// The names are saved with every group and sent between phones. Do not rename them.

export type Kind = {
  kind: string; part: 'close' | 'live' | 'work'; about: string; purpose: string;
  /** Only organizers see members and their check-ins. `choice` lets whoever starts the group decide. */
  quiet: boolean; choice?: boolean;
  /** An organizer confirms each person who joins, unless they turn that off. */
  confirm?: boolean;
  /** Nobody can share where they are, as in a workplace. */
  noLocation?: boolean;
  /** Saved under this kind, with these answers, so that older versions keep its privacy settings and can read its invitations. */
  as?: { kind: string; rows: Record<string, string[]> };
  /** Only how others are saved. Nobody picks it. */
  hidden?: boolean;
};

export const PARTS: { part: Kind['part']; title: string; detail: string }[] = [
  { part: 'close', title: 'People close to me', detail: 'Family, relatives or friends' },
  { part: 'live', title: 'Where I live', detail: 'A street, a building, a town or a region' },
  { part: 'work', title: 'An organization', detail: 'A workplace, school, charity or team' },
];

export const KINDS: Kind[] = [
  { kind: 'Family', part: 'close', about: 'The people in one home', purpose: 'So everyone at home knows the plan.', quiet: false },
  { kind: 'Extended family', part: 'close', about: 'Relatives in several homes', purpose: 'So we can find out quickly that everyone is okay.', quiet: false },
  { kind: 'Friends', part: 'close', about: 'People who look out for each other', purpose: 'So we look out for each other.', quiet: false },
  { kind: 'Neighbourhood', part: 'live', about: 'A street, a building or co-housing', purpose: 'So neighbours can check on and help each other.', quiet: false, confirm: true },
  { kind: 'Community', part: 'live', about: 'A village, a rural area, a club or a faith group', purpose: 'So our community can prepare and recover together.', quiet: false, choice: true, confirm: true },
  { kind: 'City', part: 'live', about: 'A town, a city or a district', purpose: 'So the whole town hears the same news, and every neighbourhood has someone to turn to.', quiet: true, confirm: true, as: { kind: 'City or region', rows: { 'about.area': ['One city or town'] } } },
  { kind: 'Region', part: 'live', about: 'Several towns and communities', purpose: 'So communities can help each other when one of them cannot cope alone.', quiet: true, confirm: true, as: { kind: 'City or region', rows: { 'about.area': ['Several communities'] } } },
  { kind: 'City or region', part: 'live', about: 'A town, a city, or several communities', purpose: '', quiet: true, confirm: true, hidden: true },
  { kind: 'Organization', part: 'work', about: 'Staff, volunteers or both', purpose: 'So we can reach everyone, and keep important work going.', quiet: true, choice: true, confirm: true, noLocation: true },
];
export const kindOf = (kind: string) => KINDS.find((k) => k.kind === kind);

/** What members can expect, in plain words. */
export function whoSees(k: Kind, quiet: boolean): string[] {
  return [
    quiet ? 'Only organizers see who is in the group, and their check-ins.' : 'Everyone sees who is in the group, and the check-ins each person shares.',
    k.confirm ? 'You confirm each person who joins, unless you turn that off.' : 'Anyone with your invitation can join.',
    k.noLocation || quiet ? 'Nobody shares where they are.' : 'Each person chooses whether to share where they are.',
    'Everyone can read the setup steps, the to-do list and the news.',
  ];
}

/** A name to start from. `hood` and `town` are what the person called where they live. */
export function nameIdea(kind: string, me: string, hood: string, town = ''): string {
  if (kind === 'City') return town;
  if (kind === 'Neighbourhood' || kind === 'Community') return hood;
  if (!me) return '';
  return kind === 'Family' ? `${me}'s family` : kind === 'Extended family' ? `${me}'s relatives` : kind === 'Friends' ? `${me}'s friends` : '';
}

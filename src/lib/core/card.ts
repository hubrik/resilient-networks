// The emergency card: what a paramedic needs when someone cannot speak for themselves.
// Kept on this phone and on paper. Where each line comes from is in docs/vital-info.md.

export type CardKey = 'full' | 'born' | 'conditions' | 'thinners' | 'meds' | 'allergies' | 'devices' | 'talk' | 'contact' | 'decides' | 'doctor' | 'pharmacy' | 'health';
export type Paper = 'wallet' | 'fridge';
export type MedCard = Record<CardKey, string> & {
  /** Can be opened from Emergency without the app lock. */
  show: boolean;
  /** A signed No CPR or MOST form is on the fridge. The app only points to it: the paper is what counts. */
  form: boolean;
  /** When someone last said that every line is right. 0 is never. */
  checked: number;
  /** Lines left off each printout. */
  hide: Record<Paper, CardKey[]>;
  /** What was on the card when it was last copied to the phone's own medical screen. */
  copied?: string;
};
/** Someone this person cares for. */
export type OtherCard = MedCard & { id: string };

export type CardField = { key: CardKey; label: string; hint?: string; max: number; tall?: boolean; /** Waits behind "Add more details". */ more?: boolean };
export const CARD_FIELDS: CardField[] = [
  { key: 'full', label: 'Full name', max: 80 },
  { key: 'born', label: 'Date of birth', hint: 'e.g. March 4, 1961', max: 40 },
  { key: 'conditions', label: 'Medical conditions', hint: 'e.g. Type 1 diabetes, epilepsy', max: 400, tall: true },
  { key: 'thinners', label: 'Blood thinners', hint: 'Which one, or "None"', max: 100 },
  { key: 'meds', label: 'Medications and doses', hint: 'e.g. Metformin 500 mg, twice a day', max: 400, tall: true },
  { key: 'allergies', label: 'Allergies', hint: 'To what, and what happens', max: 400, tall: true },
  { key: 'devices', label: 'Implants and devices', hint: 'e.g. Pacemaker, insulin pump, artificial hip', max: 200 },
  { key: 'talk', label: 'How to communicate', hint: 'e.g. Deaf, uses sign language. Speaks Punjabi', max: 200 },
  { key: 'contact', label: 'Who to call', hint: 'Name and phone number', max: 200 },
  { key: 'decides', label: 'Who makes health decisions if I cannot', hint: 'Name and phone number', max: 200, more: true },
  { key: 'doctor', label: 'Doctor or nurse practitioner', hint: 'Name and phone number', max: 120, more: true },
  { key: 'pharmacy', label: 'Pharmacy', hint: 'Name and phone number', max: 120, more: true },
  { key: 'health', label: 'Health card number', max: 60, more: true },
];
export const EMPTY_CARD: MedCard = {
  ...(Object.fromEntries(CARD_FIELDS.map((f) => [f.key, ''])) as Record<CardKey, string>),
  show: false, form: false, checked: 0, hide: { wallet: ['decides', 'doctor', 'pharmacy', 'health'], fridge: ['health'] },
};
/** Reads a saved card. One from an older version lacks the newer lines. */
export const cardOf = (saved: Partial<MedCard> | null | undefined): MedCard => ({ ...EMPTY_CARD, ...saved, hide: { ...EMPTY_CARD.hide, ...saved?.hide } });
export const FORM_LINE = 'I have a signed No CPR or MOST form. It is on the fridge.';

type Line = [label: string, value: string];
const lines = (c: MedCard, skip: CardKey[]): Line[] => CARD_FIELDS.filter((f) => c[f.key].trim() && !skip.includes(f.key)).map((f) => [f.label, c[f.key].trim()]);
/** On a screen for a responder. They do not need the health card number there. */
export const screenLines = (c: MedCard) => lines(c, ['health']);
export const paperLines = (c: MedCard, paper: Paper) => lines(c, c.hide[paper]);
/** For the phone's own medical screen, which anyone holding the phone can read. */
export const phoneLines = (c: MedCard) => lines(c, ['health', 'doctor', 'pharmacy', 'decides']);
export const cardSign = (c: MedCard) => JSON.stringify(phoneLines(c));
/** The card changed after it was copied to the phone's own medical screen. */
export const needsCopy = (c: MedCard) => c.copied !== undefined && c.copied !== cardSign(c);
export const isBlank = (c: MedCard) => CARD_FIELDS.every((f) => f.key === 'full' || f.key === 'contact' || !c[f.key].trim());

/** An old list of medications can do harm, so everything here is checked twice a year. */
export const HALF_YEAR = 182 * 86400_000;
export const isStale = (checked: number, now: number) => checked + HALF_YEAR <= now;
/** When to ask next. If a time has passed unanswered, half a year after it, and so on. */
export function nextCheck(checked: number, now: number): number {
  const missed = Math.max(0, Math.floor((now - checked) / HALF_YEAR));
  return checked + (missed + 1) * HALF_YEAR;
}

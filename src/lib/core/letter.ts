// "If I die": one page to print and keep with the will. It points to things and never replaces them.
// It must not read like a will, so nothing here asks who should get what.

export type LetterKey = 'executor' | 'will' | 'papers' | 'first' | 'pets' | 'wishes' | 'accounts' | 'keys';
export type LetterField = { key: LetterKey; label: string; hint?: string; max: number; tall?: boolean; info?: string };
export const LETTER_FIELDS: LetterField[] = [
  { key: 'executor', label: 'My executor', hint: 'Name and phone number', max: 200, info: 'The person named in your will to look after everything. This may not be the person to call in an emergency.' },
  { key: 'will', label: 'Where my will is', hint: 'e.g. With my notary in Nelson, copy in the blue folder', max: 300, tall: true },
  { key: 'papers', label: 'Where my other papers are', hint: 'Insurance, deed or lease, birth certificate, tax papers', max: 400, tall: true },
  { key: 'first', label: 'Who to tell first', hint: 'Names and phone numbers', max: 500, tall: true },
  { key: 'pets', label: 'Who takes the pets', hint: 'Someone who has said yes, and their number', max: 200 },
  { key: 'wishes', label: 'My wishes for a funeral or memorial', max: 600, tall: true, info: 'A wish written only here may not be binding. Tell your executor, and put it in your will or a prepaid contract if it matters to you.' },
  { key: 'accounts', label: 'Accounts to close or keep', hint: 'e.g. Credit union, phone, email, power. No passwords', max: 800, tall: true },
  { key: 'keys', label: 'Where keys are', hint: 'House, car, safe, storage', max: 300, tall: true },
];
export type LetterTick = 'notice' | 'organ' | 'apple' | 'google';
export type Letter = Partial<Record<LetterKey, string>> & { done: Partial<Record<LetterTick, boolean>>; checked: number };
export const EMPTY_LETTER: Letter = { done: {}, checked: 0 };
export const letterReady = (l: Letter) => LETTER_FIELDS.some((f) => l[f.key]?.trim());
/** A line that looks as if it holds a password or a PIN, which does not belong on paper beside a will. */
export const looksSecret = (l: Letter) => LETTER_FIELDS.some((f) => /\b(pass\s?(word|code|phrase)|pin( number| code)?)\b\s*((is|:|=)\s*\S|\S*\d)/i.test(l[f.key] ?? ''));

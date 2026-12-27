// Finds someone from My people in this phone's own contacts. Nothing leaves the phone.
type Card = { id?: string; name?: string; phoneNumbers?: { number?: string }[] };

const digits = (x = '') => x.replace(/\D/g, '');
/** The same number may be saved with or without +1, spaces or brackets. */
function sameNumber(a: string, b: string): boolean {
  const [x, y] = [digits(a), digits(b)];
  return x.length >= 10 && y.length >= 10 ? x.slice(-10) === y.slice(-10) : x.length > 0 && x === y;
}
const plain = (x = '') => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** By number first, and by name among those, as a home can share one number. By name alone only when just one has it. */
export function findCard<T extends Card>(cards: T[], who: { name: string; phone: string }): T | null {
  const named = (list: T[]) => list.filter((c) => plain(c.name) === plain(who.name));
  const byNumber = who.phone ? cards.filter((c) => c.phoneNumbers?.some((p) => sameNumber(p.number ?? '', who.phone))) : [];
  if (byNumber.length) return named(byNumber)[0] ?? byNumber[0];
  const byName = named(cards);
  return byName.length === 1 ? byName[0] : null;
}

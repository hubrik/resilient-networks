// Finding a name in a list: capitals and accents do not matter, and words can come in any order.
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function matches(query: string, ...texts: (string | null | undefined)[]): boolean {
  const all = plain(texts.filter(Boolean).join(' '));
  return plain(query).split(/\s+/).every((word) => all.includes(word));
}

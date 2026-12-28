/** Up to two letters to stand in for a photo: the first and last names. */
export function initials(name: string): string {
  const words = name.replace(/\(.*?\)/g, ' ').split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((w) => [...w][0].toLocaleUpperCase()).join('');
}

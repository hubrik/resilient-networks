// What a group's news is: how a post is kept, which ones are current, and who has answered.
// Pure functions. A post is a shared item of kind "notice". Its full text stays in `what`,
// because that is all older versions of the app show. Everything else is extra detail.

export type PostType = 'update' | 'help' | 'know' | 'urgent' | 'ask';
export const POST_TYPES: { type: PostType; label: string; hint: string }[] = [
  { type: 'update', label: 'Update', hint: 'What is happening' },
  { type: 'help', label: 'We need help', hint: 'People can answer “I can help”' },
  { type: 'know', label: 'Good to know', hint: 'Useful for longer than a day' },
  { type: 'urgent', label: 'Urgent', hint: 'Asks everyone to answer “Got it”' },
  { type: 'ask', label: 'Question', hint: 'People pick one answer' },
];
export const MAX_OPTIONS = 5;
export const typeLabel = (t: PostType) => POST_TYPES.find((x) => x.type === t)!.label;

export type PostData = {
  what: string; title?: string; type?: PostType; pin?: boolean; /** Moves to older posts after this. */ until?: number | null;
  /** When it was first sent. `at` moves with every change. */ posted?: number;
  /** When the words last changed. */ changed?: number;
  /** The group it was passed on from. */ from?: string;
  /** Which post it was passed on from, as `seenKey` names it. */ source?: string;
  /** No replies on this one. */ quiet?: boolean;
  /** Answers to choose from, for a question. */ options?: string[];
  /** The meeting it is about. */ meeting?: string;
  /** The suggestion it came from. */ suggestion?: string;
};
type Raw = { id: string; owner: string; at: number; data: PostData };
export type Post = Required<Pick<PostData, 'title' | 'type' | 'pin' | 'quiet' | 'posted'>> & Pick<PostData, 'changed' | 'from' | 'until' | 'meeting'> & { id: string; owner: string; body: string; options: string[] };

const DAY = 86400_000;
export const POST_CURRENT = 30 * DAY;
export const MAX_PINS = 2;
const text = (v: unknown) => (typeof v === 'string' ? v : '');
/** How older versions show the answers to a question: as the last lines of the text. */
const asLines = (o: string[]) => (o.length ? `\n${o.map((x) => `• ${x}`).join('\n')}` : '');
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** Reads a post from any version of the app. */
export function postOf(i: Raw): Post {
  const d = i.data;
  const what = text(d.what);
  const title = text(d.title) && what.startsWith(text(d.title)) ? text(d.title) : '';
  const options = d.type === 'ask' && Array.isArray(d.options) ? (d.options as unknown[]).filter((o): o is string => typeof o === 'string').slice(0, MAX_OPTIONS) : [];
  const end = what.endsWith(asLines(options)) ? asLines(options).length : 0;
  return {
    id: i.id, owner: i.owner, title, options, body: what.slice(title.length, what.length - end).trim(),
    type: POST_TYPES.some((x) => x.type === d.type) ? d.type! : 'update',
    pin: d.pin === true, quiet: d.quiet === true, posted: time(d.posted) ?? i.at, changed: time(d.changed), until: time(d.until), from: text(d.from) || undefined, meeting: text(d.meeting) || undefined,
  };
}

/** What to save. With `old`, the first sending time is kept, and new words are marked as a change. */
export function postData(p: { title: string; body: string; type: PostType; pin?: boolean; until?: number | null; from?: string; source?: string; suggestion?: string; meeting?: string; options?: string[] }, now: number, old?: Raw): PostData {
  const title = p.title.trim();
  const body = p.body.trim();
  const options = p.type === 'ask' ? [...new Set((p.options ?? []).map((o) => o.trim()).filter(Boolean))].slice(0, MAX_OPTIONS) : [];
  const what = (body ? `${title}\n${body}` : title) + asLines(options);
  const before = old && postOf(old);
  const rest = { ...old?.data, what, title, type: p.type, pin: !!p.pin, until: p.until ?? null, posted: before?.posted ?? now };
  if (before && (old!.data.what !== what || before.type !== p.type)) rest.changed = now;
  if (options.length) rest.options = options; else delete rest.options;
  if (p.from) rest.from = p.from;
  if (p.source) rest.source = p.source;
  if (p.meeting) rest.meeting = p.meeting;
  if (p.suggestion) rest.suggestion = p.suggestion;
  return rest;
}

export const isCurrent = (p: Post, now: number) => (p.until ? p.until > now : p.pin || p.posted > now - POST_CURRENT);
/** Pinned first, then the newest. Anything whose time is over is in `older`, pinned or not. */
export function sortPosts(items: Raw[], now: number): { current: Post[]; older: Post[] } {
  const all = items.map(postOf).sort((a, b) => b.posted - a.posted);
  const current = all.filter((p) => isCurrent(p, now));
  return { current: [...current.filter((p) => p.pin), ...current.filter((p) => !p.pin)], older: all.filter((p) => !isCurrent(p, now)) };
}
export const findPosts = (posts: Post[], words: string) => {
  const want = words.toLowerCase().split(/\s+/).filter(Boolean);
  return posts.filter((p) => want.every((w) => `${p.title} ${p.body}`.toLowerCase().includes(w)));
};

/** Marks a post as read. New words make it unread again, so nobody acts on the old ones. */
export const seenKey = (p: Pick<Post, 'id' | 'changed'>) => (p.changed ? `${p.id}:${p.changed}` : p.id);

export type Answer = { id: string; owner: string; at: number; data: { to?: string; ack?: boolean; /** Which wording it answers: the post's `changed`, or 0. */ of?: number; say?: unknown; done?: boolean } };
/** “Got it” counts only for the words the post has now. After a correction, everyone is asked again. */
export function answersTo({ id, changed = 0 }: Pick<Post, 'id' | 'changed'>, replies: Answer[]) {
  const all = replies.filter((r) => r.data.to === id);
  return {
    acks: all.filter((r) => r.data.ack === true && (r.data.of ?? 0) === changed),
    helpers: all.filter((r) => answersTask(r.data) && !r.data.done),
    says: all.filter((r) => text(r.data.say).trim()).map((r) => ({ id: r.id, owner: r.owner, at: r.at, say: text(r.data.say).slice(0, 500) })).sort((a, b) => a.at - b.at),
  };
}
/** Everyone's latest pick, for the answers the question has now. An item of kind "vote", which older versions skip. */
export type Vote = { id: string; owner: string; at: number; data: { to?: string; of?: number; pick?: unknown } };
export function tally(p: Pick<Post, 'id' | 'changed' | 'options'>, votes: Vote[]) {
  const latest = new Map<string, Vote>();
  for (const v of votes) if (v.data.to === p.id && (v.data.of ?? 0) === (p.changed ?? 0) && v.at > (latest.get(v.owner)?.at ?? -1)) latest.set(v.owner, v);
  return p.options.map((label, n) => ({ label, who: [...latest.values()].filter((v) => v.data.pick === n).map((v) => v.owner) }));
}
/** Whether a reply answers a task. "Got it" and words under a post do not. */
export const answersTask = (d: { ack?: boolean; say?: unknown }) => !d.ack && d.say === undefined;

/** Who may reply with words: members of groups where people see each other, unless an organizer turned it off. */
export const canReply = (g: { kind: string; broadcast: number }, off: boolean, p: Pick<Post, 'quiet'>) => !g.broadcast && g.kind !== 'Organization' && !off && !p.quiet;
/** Where the group's own switch is kept, among its setup answers. */
export const REPLIES_KEY = 'news.replies';

/** The same post as a text message. */
export const asText = (p: Post, group: string) => [`${group}: ${p.title}`.trim(), p.body + asLines(p.options), 'From an organizer. Not an official alert.'].filter(Boolean).join('\n');

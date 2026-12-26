// Reporting a person or a post. We cannot read what groups share, so a report
// is an email that the person sees in full, and sends themselves.

export const CONTACT = 'hubrik@gmail.com';
/** The website builds these two pages from docs/privacy-policy.md and docs/support.md. */
const SITE = 'https://resilientnetworks.org';
export const POLICY = { label: 'Read the privacy policy', url: `${SITE}/privacy` };
export const SUPPORT = { label: 'Common questions', url: `${SITE}/help` };

export const REASONS = [
  'Threats, bullying or harassment',
  'Hateful, sexual or violent content',
  'False information that could hurt someone',
  'Pretending to be someone else',
  'Something else',
] as const;

export type Report = {
  reason: string;
  /** Their account number, which is all our server knows them by. */
  user: string;
  group: string;
  /** What they wrote, only when the person reporting chose to include it. */
  words?: string;
  /** Anything they want to add. */
  more?: string;
};

export function reportText(r: Report): string {
  return [
    `What is wrong: ${r.reason}`,
    r.words?.trim() && `What they wrote:\n${r.words.trim().slice(0, 1000)}`,
    r.more?.trim() && `More about it:\n${r.more.trim().slice(0, 1000)}`,
    `Account number: ${r.user}`,
    r.group && `Group number: ${r.group}`,
  ].filter(Boolean).join('\n\n');
}

export const mailto = (subject: string, body = '') =>
  `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}${body && `&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`}`;

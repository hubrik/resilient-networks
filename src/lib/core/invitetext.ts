/** The message that goes with one or more invitations. The person sees it, and can change it, before it is sent. */
export function inviteText(list: { group: string; link: string; code: string | null }[], days = 7): string {
  const ends = `${list.length > 1 ? 'These invitations expire' : 'This invitation expires'} in ${days} ${days === 1 ? 'day' : 'days'}.`;
  if (list.length === 1) {
    const [i] = list;
    return `Join ${i.group} on Resilient Networks, so we can check on each other in an emergency.\n${i.link}${i.code ? `\nOr open the app and type the code ${i.code}` : ''}\n${ends}`;
  }
  return [
    'Join these groups on Resilient Networks, so we can check on each other in an emergency. Open each link, or type its code in the app.',
    ...list.map((i) => `${i.group}${i.code ? ` (code ${i.code})` : ''}:\n${i.link}`), ends,
  ].join('\n\n');
}

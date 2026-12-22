/** A status without its time can mislead: "Safe" last month says nothing about today. */
export const when = (ms: number) => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

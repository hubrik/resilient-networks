// When the bars at the top and bottom slide out of the way: down the page hides them, up the page brings them back.

/** `from` is where the page last turned around, or where the bars last moved. */
export type Bars = { hidden: boolean; from: number };

/** A finger resting on the screen wobbles by a few points. That is not scrolling. */
const WOBBLE = 8;

/** `max` is as far as the page scrolls, and `header` the height of the bar at the top. */
export function scrolled({ hidden, from }: Bars, y: number, max: number, header: number): Bars {
  // An iPhone lets a page be pulled past both ends, and springs it back. That is not scrolling either.
  const at = Math.max(0, Math.min(y, max));
  // Any higher and there would be an empty strip where the header was.
  if (at < header) return { hidden: false, from: at };
  const turn = hidden ? Math.max(from, at) : Math.min(from, at);
  return Math.abs(at - turn) > WOBBLE ? { hidden: !hidden, from: at } : { hidden, from: turn };
}

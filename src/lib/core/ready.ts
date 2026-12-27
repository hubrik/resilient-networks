// Getting ready used to be one list for a household. Now each person has their own, and the household has another.
import { kitItems, type Answers } from '../../content/steps.ts';
import type { Db } from '../../db/schema.ts';

/** Steps that are about one person, so they are never sent, even to the people they live with. */
export const PERSONAL = ['app', 'warnings', 'people', 'papers', 'bag', 'groups'];

const KIT = kitItems(undefined);
const at = (start: string) => KIT.findIndex((x) => x.startsWith(start));
const [WATER, FOOD, LIGHT, RADIO, AID, PAPERS, CASH, CHARGER, MASKS, CLOTHES] = ['Water', 'Food', 'Flashlight', 'Battery', 'First aid', 'Copies', 'Cash', 'Phone', 'N95', 'Change'].map(at);
/** What came after those depended on the household, so it is found by its words. */
const EXTRA: Record<string, string> = { '7 days': 'medicine', Diapers: 'children', Backup: 'power', 'Pet food': 'pets' };

/** What was ticked in the old list, by where it is now. A new task takes the place of all the old ones it names. */
export function carried(answers: Record<string, Answers>): Record<string, string[]> {
  const kit = (...n: number[]) => n.map((i) => `kit.k${i}`);
  const out: Record<string, string[]> = {
    'bag.food': kit(WATER, FOOD), 'bag.light': kit(LIGHT), 'bag.radio': kit(RADIO), 'bag.aid': kit(AID), 'bag.papers': kit(PAPERS, CASH),
    'bag.charger': kit(CHARGER), 'bag.masks': kit(MASKS), 'bag.clothes': kit(CLOTHES),
    'papers.paper': kit(PAPERS), 'papers.cash': kit(CASH), 'stay.water': kit(WATER), 'stay.food': kit(FOOD), 'app.map': ['warnings.offline'],
  };
  kitItems(answers.household).forEach((label, i) => {
    const key = Object.keys(EXTRA).find((x) => label.startsWith(x));
    if (key) out[`bag.${EXTRA[key]}`] = kit(i);
  });
  const ticked = (x: string) => { const [step, key] = x.split('.'); return answers[step]?.[key] === true; };
  return Object.fromEntries(Object.entries(out).filter(([, from]) => from.every(ticked)));
}

/** Once on each phone: ticks from the old list go to where they are now. The old ones stay as they were. */
export async function carryOver(db: Db) {
  if (await db.getFirstAsync("SELECT key FROM settings WHERE key = 'ownList'")) return;
  const rows = await db.getAllAsync<{ step: string; key: string; value: string; at: number }>('SELECT step, key, value, at FROM answers');
  const answers: Record<string, Answers> = {};
  const when: Record<string, number> = {};
  for (const r of rows) {
    (answers[r.step] ??= {})[r.key] = JSON.parse(r.value);
    when[`${r.step}.${r.key}`] = r.at;
  }
  for (const [to, from] of Object.entries(carried(answers))) {
    const [step, key] = to.split('.');
    // With its old date, so that the yearly look at the bag still comes on time.
    await db.runAsync("INSERT OR IGNORE INTO answers (step, key, value, at, by) VALUES (?, ?, 'true', ?, '')", step, key, Math.max(...from.map((x) => when[x])));
  }
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('ownList', 'true')");
}

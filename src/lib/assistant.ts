// Layered assistant. Providers are tried in order and the first that can
// answer wins, so the app degrades gracefully:
//   1. cloud model (when online and configured)
//   2. on-device model (when the phone supports one; added later via a
//      native module, e.g. Apple Foundation Models or Gemini Nano)
//   3. search over the guides saved on the phone (always available)
// The emergency flow never depends on this: it is driven by the decision tree.
import { TREE } from '../content/tree';
import { STEPS, kitItems } from '../content/steps';
import { RECOVERY_STEPS, SUPPORT } from '../content/recover';

export type Reply = { text: string; source: string; layer: 'cloud' | 'device' | 'guides' };

export interface Provider {
  layer: Reply['layer'];
  available(): Promise<boolean>;
  ask(question: string): Promise<Reply | null>;
}

// ---- layer 3: offline guide search ----
type Doc = { src: string; text: string };
const DOCS: Doc[] = [];
for (const n of Object.values(TREE)) if (n.kind === 'action') n.steps.forEach((text) => DOCS.push({ src: n.title, text }));
for (const s of STEPS) {
  DOCS.push({ src: s.title, text: s.why });
  if (s.tasks !== 'kit') s.tasks.forEach((t) => DOCS.push({ src: s.title, text: t.label }));
}
kitItems(undefined).forEach((text) => DOCS.push({ src: 'Grab-and-go kit', text: `Kit: ${text}` }));
RECOVERY_STEPS.forEach((text) => DOCS.push({ src: 'Recovery', text }));
SUPPORT.forEach((s) => DOCS.push({ src: 'Support', text: `${s.title}: ${s.body}` }));
DOCS.push({
  src: 'Gas leak',
  text: 'If you smell gas, leave the building now. Do not use light switches, phones or flames inside. From outside, call 911 or the FortisBC gas emergency line, 1-800-663-9911.',
});

const STOP = new Set('the a an i to do of in on is it my what how should and or for if can with when are you your there'.split(' '));
const toks = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|es|s)$/, ''));

export function searchGuides(question: string): Reply {
  const qt = toks(question);
  const scored = DOCS.map((d) => ({ d, n: toks(`${d.text} ${d.src}`).filter((w) => qt.includes(w)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  if (!scored.length) {
    return {
      layer: 'guides',
      source: 'Saved guides',
      text: "I couldn't find that in the guides saved on this phone. Try words like smoke, flood, kit, gas or insurance. If anyone is in danger, call 911.",
    };
  }
  const top = scored.filter((x) => x.n === scored[0].n).slice(0, 3);
  return {
    layer: 'guides',
    text: top.map((x) => x.d.text).join(' '),
    source: [...new Set(top.map((x) => x.d.src))].join(', '),
  };
}

const guides: Provider = { layer: 'guides', available: async () => true, ask: async (q) => searchGuides(q) };

// ---- layer 1: cloud ----
// Calls our own backend (never a model provider directly from the phone), set
// with EXPO_PUBLIC_ASSISTANT_URL. The backend adds the safety rules: never
// restate an official order, always route danger to 911, cite sources.
const CLOUD_URL = process.env.EXPO_PUBLIC_ASSISTANT_URL;
export function cloudProvider(isOnline: () => boolean): Provider {
  return {
    layer: 'cloud',
    available: async () => !!CLOUD_URL && isOnline(),
    ask: async (question) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      try {
        const res = await fetch(`${CLOUD_URL}/ask`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ question }),
          signal: ctrl.signal,
        });
        if (!res.ok) return null;
        const j = (await res.json()) as { text: string; source?: string };
        return { layer: 'cloud', text: j.text, source: j.source ?? 'Online assistant' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export async function ask(question: string, providers: Provider[]): Promise<Reply> {
  for (const p of [...providers, guides]) {
    try {
      if (await p.available()) {
        const r = await p.ask(question);
        if (r) return r;
      }
    } catch {
      // fall through to the next layer
    }
  }
  return searchGuides(question);
}

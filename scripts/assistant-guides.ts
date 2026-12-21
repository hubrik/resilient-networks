// Writes the guides the online assistant may answer from, taken from the app's own content.
import { writeFileSync } from 'node:fs';
import { DOCS } from '../src/content/guides.ts';

writeFileSync(new URL('../supabase/functions/ask/guides.json', import.meta.url), `${JSON.stringify(DOCS, null, 1)}\n`);
console.log(`Wrote ${DOCS.length} guides.`);

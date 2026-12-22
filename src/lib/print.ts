// Paper: plan cards for people without a smartphone, posters, and the
// recovery kit. Made on the phone; nothing is uploaded.
import * as Print from 'expo-print';
import { qrPath } from '../components/Qr';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const qr = (text: string, mm: number) => {
  const { d, size } = qrPath(text);
  return `<svg viewBox="0 0 ${size} ${size}" style="width:${mm}mm;height:${mm}mm"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}"/></svg>`;
};
const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><style>
@page{margin:16mm}*{box-sizing:border-box}body{font:14pt/1.45 -apple-system,Roboto,Helvetica,Arial,sans-serif;color:#0b1a26;margin:0}
h1{font-size:28pt;line-height:1.15;margin:0 0 4mm}h2{font-size:16pt;margin:8mm 0 2mm}p{margin:0 0 3mm}
.c{text-align:center}.code{font-size:34pt;font-weight:800;letter-spacing:2pt}.line{border-bottom:1px solid #4d6070;min-height:9mm;padding-top:2mm}
.card{border:2px solid #0c3a5b;border-radius:4mm;padding:8mm;page-break-inside:avoid}small{color:#4d6070;font-size:11pt}
ol.w{columns:2;font-size:17pt;font-weight:700}</style></head><body>${body}</body></html>`;
/** Closing the print sheet is reported as an error on iPhone; it is not one. */
const print = (html: string) => Print.printAsync({ html }).catch((e: Error) => {
  if (!/did not complete|cancel/i.test(e.message)) throw e;
});

export const printPoster = (group: string, link: string, code: string) => print(page(`<div class="c">
<p>Neighbours look after each other first.</p><h1>Join ${esc(group)}</h1>
<p>Know who is safe and who needs help, even when the internet is down.</p>${qr(link, 90)}
<h2>1. Get the Resilient Networks app</h2><h2>2. Open People, tap +, then Join a group</h2><p>Scan this code, or type:</p>
<p class="code">${esc(code)}</p><small>No account needed. Not a replacement for 911 or official alerts.</small></div>`));

/** A post as a one-page notice, for a board or a door. */
export const printNotice = (group: string, n: { title: string; body: string; when: string; type: string }) => print(page(`<small>${esc(group)} · ${esc(n.type)}</small>
<h1>${esc(n.title || n.type)}</h1>${n.body.split('\n').map((l) => `<p style="font-size:18pt">${esc(l) || '&nbsp;'}</p>`).join('')}
<div class="line"></div><small>Written ${esc(n.when)} by an organizer of ${esc(group)}. Not an official alert. In danger? Call 911.</small>`));

/** A meeting on paper: the plan with room to write, or what came out of it. */
export const printMeeting = (group: string, m: { title: string; when: string; where: string; parts: { at: string; t: string; how?: string }[]; notes: string }) => print(page(`<small>${esc(group)}</small><h1>${esc(m.title)}</h1>
<p><b>${esc([m.when, m.where].filter(Boolean).join(', '))}</b></p>
${m.notes ? m.notes.split('\n').map((l) => `<p>${esc(l) || '&nbsp;'}</p>`).join('') : `${m.parts.map((p) => `<h2>${esc(p.at)} ${esc(p.t)}</h2>${p.how ? `<p>${esc(p.how)}</p>` : ''}<div class="line"></div>`).join('')}
<h2>We decided</h2><div class="line"></div><div class="line"></div><h2>Who will do what, and by when</h2><div class="line"></div><div class="line"></div><div class="line"></div><h2>Who came</h2><div class="line"></div><div class="line"></div>`}`));

export type Pack = {
  group: string; purpose: string; day: string; contacts: { name: string; phone: string; note: string }[]; checks: string[]; buddies: string[];
  places: { what: string; type: string; detail: string }[]; jobs: { what: string; who: string }[]; notes: { label: string; text: string }[]; next: string;
};
/** The group's plan on paper: for the fridge, and for people without a phone. Empty lines are for writing on. */
export const printPack = (x: Pack) => {
  const lines = (n: number) => '<div class="line"></div>'.repeat(n);
  const part = (title: string, rows: string[], empty = 2) => `<h2>${title}</h2>${rows.map((r) => `<p>${r}</p>`).join('') || lines(empty)}`;
  const two = (a: string, b: string) => `<b>${esc(a)}</b>${b ? `${a.endsWith('?') ? '' : ':'} ${esc(b)}` : ''}`;
  return print(page(`<h1>${esc(x.group)}</h1>${x.purpose ? `<p>${esc(x.purpose)}</p>` : ''}
<p><b>In danger? Call 911.</b> Listen to local radio for official instructions.</p>
${part('Where we meet, and other places', x.places.map((p) => `${two(p.what, p.type)}${p.detail ? `. ${esc(p.detail)}` : ''}`))}
${part('Who checks on whom', x.checks.map(esc))}${x.buddies.length ? part('Buddies', x.buddies.map(esc)) : ''}
${part('Who does what', x.jobs.map((j) => two(j.what, j.who)))}
${x.notes.length ? part('Our plan', x.notes.map((n) => two(n.label, n.text))) : ''}
${x.next ? part('Next meeting', [esc(x.next)]) : ''}
${part('People', x.contacts.map((c) => `${two(c.name, c.phone || '________________')}${c.note ? `. ${esc(c.note)}` : ''}`), 6)}
<small>Printed ${esc(x.day)}. This page has names and phone numbers, so keep it inside your home and recycle old copies safely.</small>`));
};

export type PlanCard = { name: string; buddy: string; buddyPhone: string; meet: string; meetFar: string; route: string; contact: string; group: string };
export const printCard = (c: PlanCard) => {
  const line = (label: string, v: string) => `<h2>${label}</h2><div class="line">${esc(v)}</div>`;
  return print(page(`<div class="card"><h1>${esc(c.name)}: my emergency plan</h1>
<p><b>In danger? Call 911.</b> Listen to local radio for official instructions.</p>
${line('My buddy, who will check on me in person', [c.buddy, c.buddyPhone].filter(Boolean).join(', '))}
${line('We meet at', c.meet)}${line('If we have to leave the area', c.meetFar)}${line('Way out', c.route)}
${line('Out-of-area contact', c.contact)}${line('My medications and what I need help with', '')}
<h2>If I am safe</h2><p>I put a white cloth or this card in a front window, so my buddy can see it.</p>
<small>${esc(c.group)}. Keep this by the door, with a copy in your wallet.</small></div>`));
};

export const printWallet = (c: { full: string; born: string; conditions: string; meds: string; allergies: string; health: string; contact: string }) => {
  const row = (label: string, v: string) => (v ? `<p><b>${label}:</b> ${esc(v)}</p>` : '');
  return print(page(`<div style="width:86mm;border:1px dashed #0c3a5b;padding:4mm;font-size:9pt;line-height:1.3">
<h2 style="margin:0 0 2mm;font-size:12pt">In an emergency</h2>${row('Name', c.full)}${row('Born', c.born)}${row('Conditions', c.conditions)}
${row('Medications', c.meds)}${row('Allergies', c.allergies)}${row('Health card', c.health)}${row('Call', c.contact)}</div>
<small>Cut along the line and keep it in your wallet.</small>`));
};

export type PetSheet = { name: string; line: string; photo: string | null; facts: [label: string, value: string][] };
/** One page for each pet, with a large photo, for whoever is looking after them or looking for them. */
const petPages = (pets: PetSheet[]) => page(pets.map((p, i) => `<div style="font-size:12pt;line-height:1.35${i ? ';page-break-before:always' : ''}"><h1>${esc(p.name)}</h1>${p.line ? `<p>${esc(p.line)}</p>` : ''}
${p.photo ? `<img src="${esc(p.photo)}" style="display:block;max-width:100%;max-height:80mm;border-radius:4mm;margin:0 0 5mm">` : ''}
<div style="columns:2">${p.facts.map(([label, v]) => `<p style="margin-bottom:2mm;break-inside:avoid"><b>${esc(label)}</b><br>${esc(v).replace(/\n/g, '<br>')}</p>`).join('')}</div></div>`).join(''));
export const printPets = (pets: PetSheet[]) => print(petPages(pets));
/** The same pages as a file. Returns where it is. */
export const petsPdf = async (pets: PetSheet[]) => (await Print.printToFileAsync({ html: petPages(pets) })).uri;

export const printRecovery = (words: string, email: string) => print(page(`<h1>Backup words</h1>
<p>Keep this somewhere safe and dry, not on your phone. Anyone who has these words and can open your email can read your groups.</p>
<h2>Your 12 words</h2><ol class="w">${words.split(' ').map((w) => `<li>${esc(w)}</li>`).join('')}</ol>
<h2>The same words as a code</h2>${qr(words, 45)}
<h2>To get back in on a new phone</h2><p>Open the app, then the gear on Home, then Backup and new phone, then “I have my 12 backup words”. ${email ? `Use the email ${esc(email)}.` : ''}</p>
<small>This brings back your groups. Notes and photos kept only on the lost phone cannot be brought back.</small>`));

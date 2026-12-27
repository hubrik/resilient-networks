// Paper: plan cards for people without a smartphone, posters, and the
// recovery kit. Made on the phone; nothing is uploaded.
import * as Print from 'expo-print';
import { qrPath } from '../components/Qr';
import { paperLines, type MedCard } from './core/card.ts';
import { LETTER_FIELDS, type Letter } from './core/letter.ts';
import { SHEET_FIELDS, type Shown } from './core/sheet.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const qr = (text: string, mm: number) => {
  const { d, size } = qrPath(text);
  return `<svg viewBox="0 0 ${size} ${size}" style="width:${mm}mm;height:${mm}mm"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}"/></svg>`;
};
const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><style>
@page{margin:16mm}*{box-sizing:border-box}body{font:14pt/1.45 -apple-system,Roboto,Helvetica,Arial,sans-serif;color:#0b1a26;margin:0}
h1{font-size:28pt;line-height:1.15;margin:0 0 4mm}h2{font-size:16pt;margin:8mm 0 2mm;page-break-after:avoid}p{margin:0 0 3mm}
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
  return print(page(`<h1>${esc(x.group)}</h1>${x.purpose ? `<p>${br(x.purpose)}</p>` : ''}
<p><b>In danger? Call 911.</b> Listen to local radio for official instructions.</p>
${part('Where we meet, and other places', x.places.map((p) => `${two(p.what, p.type)}${p.detail ? `. ${esc(p.detail)}` : ''}`))}
${part('Who checks on whom', x.checks.map(esc))}${x.buddies.length ? part('Buddies', x.buddies.map(esc)) : ''}
${part('Who does what', x.jobs.map((j) => two(j.what, j.who)))}
${x.notes.length ? part('Our plan', x.notes.map((n) => two(n.label, n.text).replace(/\n/g, '<br>'))) : ''}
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

const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const shortDay = (ms: number) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const br = (s: string) => esc(s).replace(/\n/g, '<br>');
/** Cards say when they were last checked, so that a crew can tell an old one. */
const dated = (checked: number) => (checked ? `Last checked ${shortDay(checked)}` : 'Not dated');
const FORM = 'Signed No CPR or MOST form: on the fridge.';

export const printWallet = (c: MedCard) => print(page(`<div style="width:86mm;border:1px dashed #0c3a5b;padding:4mm;font-size:9pt;line-height:1.3">
<h2 style="margin:0 0 2mm;font-size:12pt">In an emergency</h2>${paperLines(c, 'wallet').map(([label, v]) => `<p style="margin:0 0 1mm"><b>${esc(label)}:</b> ${esc(v)}</p>`).join('')}
${c.form ? `<p style="margin:0 0 1mm"><b>${FORM}</b></p>` : ''}<small style="font-size:8pt">${dated(c.checked)}</small></div>
<small>Cut along the line and keep it in your wallet.</small>`));

/** One page in large type. The lines a crew needs in the first minute stand out. */
export const printFridge = (c: MedCard) => {
  const first = ['Allergies', 'Blood thinners', 'Medical conditions', 'Implants and devices'];
  const rows = paperLines(c, 'fridge').filter(([l]) => l !== 'Full name' && l !== 'Date of birth');
  const born = c.hide.fridge.includes('born') ? '' : c.born;
  const row = ([label, v]: [string, string]) => `<div style="margin:0 0 5mm;page-break-inside:avoid;${first.includes(label) ? 'border-left:2.5mm solid #b3261e;padding-left:4mm' : 'padding-left:6.5mm'}"><div style="font-size:13pt;color:#4d6070">${esc(label)}</div><div style="font-size:19pt;font-weight:700;line-height:1.3">${br(v)}</div></div>`;
  return print(page(`<div style="border-bottom:1mm solid #b3261e;margin-bottom:6mm"><p style="margin:0;font-size:15pt;font-weight:700;color:#b3261e">For paramedics: medical information</p>
<h1 style="margin-bottom:2mm">${esc(c.hide.fridge.includes('full') ? '' : c.full)}</h1>${born ? `<p style="font-size:17pt">Born ${esc(born)}</p>` : ''}</div>
${[...rows.filter(([l]) => first.includes(l)), ...rows.filter(([l]) => !first.includes(l))].map(row).join('')}
${c.form ? `<div class="card" style="padding:4mm"><b>${FORM}</b></div>` : ''}
<p style="margin-top:6mm"><small>${dated(c.checked)}. Keep this on the fridge, inside your home. Print it again when something changes.</small></p>`));
};

/** The rescue sheet for a home, with every photo there is. `photo` is the full one. */
export const printSheet = (s: Shown, photo: string | null) => {
  const part = (p: 'home' | 'find' | 'tell') => SHEET_FIELDS.filter((f) => f.part === p && s[f.key]).map((f) => `<p><b>${esc(f.label)}:</b> ${br(s[f.key]!)}</p>`).join('');
  const img = (src: string, size: string) => `<img src="${esc(src)}" style="${size};border-radius:3mm">`;
  const jpeg = (b: string) => `data:image/jpeg;base64,${b}`;
  const section = (title: string, body: string) => (body ? `<h2 style="margin:6mm 0 2mm">${title}</h2>${body}` : '');
  const face = photo ?? (s.photo ? jpeg(s.photo) : null);
  return print(page(`<div style="font-size:12.5pt;line-height:1.35"><h1>${esc(s.address || 'Our home')}</h1>
<p style="font-size:15pt"><b>${s.people.length === 1 ? '1 person lives' : `${s.people.length} people live`} here${s.pets.length ? `, and ${s.pets.length === 1 ? '1 pet' : `${s.pets.length} pets`}` : ''}.</b></p>
${s.people.map((p) => `<div style="margin:0 0 3mm;page-break-inside:avoid;${p.help?.length || p.note ? 'border-left:2.5mm solid #b3261e;padding-left:4mm' : 'padding-left:6.5mm'}"><b style="font-size:15pt">${esc(p.name)}${p.age ? `, ${esc(p.age)}` : ''}</b>${p.sleeps ? `<br>Sleeps: ${esc(p.sleeps)}` : ''}${p.help?.length ? `<br><b>${esc(p.help.join('. '))}</b>` : ''}${p.note ? `<br>${br(p.note)}` : ''}</div>`).join('')}
${section('Pets', s.pets.map((p) => `<div style="display:flex;gap:4mm;margin:0 0 3mm;page-break-inside:avoid">${p.photo ? img(jpeg(p.photo), 'width:28mm;height:28mm;object-fit:cover') : ''}<div><b>${esc(p.name)}</b>${p.type ? `, ${esc(p.type.toLowerCase())}` : ''}${[p.looks, p.hides && `Hides: ${p.hides}`, p.nature && `With strangers: ${p.nature}`].filter(Boolean).map((x) => `<br>${br(x!)}`).join('')}</div></div>`).join(''))}
${section('The home', SHEET_FIELDS.some((f) => f.part === 'home' && f.key !== 'address' && s[f.key]) ? part('home') : '')}
${section(`Finding ${esc(s.by || 'me')}`, face || part('find') ? `<div style="display:flex;gap:5mm;page-break-inside:avoid">${face ? img(face, 'max-width:45mm;max-height:55mm') : ''}<div>${part('find')}</div></div>` : '')}
${section('Who to tell', part('tell'))}
<p style="margin-top:6mm"><small>${dated(s.checked)}. Keep this inside, on the fridge. Never put it on an outside door or window: it says who needs help and how to get in.</small></p></div>`));
};

/** "If I die": one page to keep with the will. */
export const printLetter = (name: string, l: Letter) => print(page(`<div style="font-size:12pt;line-height:1.35"><h1>If I die${name ? `: ${esc(name)}` : ''}</h1>
<p><b>This is not a will.</b> It says where to find things and who to call. Keep it with my will.</p>
${LETTER_FIELDS.filter((f) => l[f.key]?.trim()).map((f) => `<div style="margin:0 0 4mm;page-break-inside:avoid"><h2 style="margin:0;font-size:13pt">${esc(f.label)}</h2>${br(l[f.key]!.trim())}</div>`).join('')}
<small>Printed ${esc(today())}. If a newer page exists, use that one. It holds no passwords.</small></div>`));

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
<h2>To get back in on a new phone</h2><p>Open the app, then the menu at the top left, then Settings, then Backup and new phone, then “I have my 12 backup words”. ${email ? `Use the email ${esc(email)}.` : ''}</p>
<small>This brings back your groups. Notes and photos kept only on the lost phone cannot be brought back.</small>`));

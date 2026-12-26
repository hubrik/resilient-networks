// Builds the website into dist/. The privacy policy and help pages come from
// docs/, so the site, the app and the App Store all show the same words.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { marked } from 'marked';

const here = (path) => new URL(path, import.meta.url);
const SITE = 'https://resilientnetworks.org';
const REPO = 'https://github.com/hubrik/resilient-networks';
const MARK = '<path d="M6 184L6 80C6 0 135 0 141 58C128 58 115 62 106 68C97 40 41 43 41 80L41 184Z"/><path d="M78 184L78 123C78 44 194 44 194 123L194 184L162 184L162 123C162 85 110 85 110 123L110 184Z"/>';

/** Where links between the docs go on the site. Anything else in docs/ is on GitHub. */
const PAGES = { 'privacy-policy.md': '/privacy', 'support.md': '/help' };

const esc = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const page = ({ path, title, description, body, kind }) => `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0c3a5b">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Resilient Networks news" href="/news.xml">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body class="${kind}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="name" href="/"><svg viewBox="0 8 200 184" aria-hidden="true">${MARK}</svg>Resilient Networks</a>
<nav aria-label="Main"><a href="/#how">How it works</a><a href="/news">News</a><a href="/privacy">Privacy</a><a href="/help">Help</a></nav>
</header>
<main id="main">
${body}
</main>
<footer>
<p class="danger"><strong>In danger? Call 911 or your local emergency number.</strong> Always follow official alerts and orders. The app and this website don't replace them.</p>
<nav aria-label="Footer"><a href="/news">News</a><a href="/privacy">Privacy policy</a><a href="/help">Help and contact</a><a href="${REPO}">Source code</a></nav>
</footer>
</body>
</html>
`;

const fromDocs = (file) => {
  const text = readFileSync(here(`../docs/${file}`), 'utf8')
    .replace(/\]\(([\w-]+\.md)\)/g, (_, to) => `](${PAGES[to] ?? `${REPO}/blob/main/docs/${to}`})`);
  const html = marked.parse(text)
    .replaceAll('<table>', '<div class="scroll" tabindex="0" role="region" aria-label="Table"><table>')
    .replaceAll('</table>', '</table></div>');
  return `<article>${html}</article>`;
};

/** News posts: news/YYYY-MM-DD-some-words.md, newest first. Files that start with _ are drafts and are left out. */
const posts = readdirSync(here('news')).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort().reverse().map((file) => {
  const [, date, slug] = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/.exec(file) ?? [];
  const [, head, text] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(readFileSync(here(`news/${file}`), 'utf8')) ?? [];
  const field = (name) => new RegExp(`^${name}: *(.+)$`, 'm').exec(head ?? '')?.[1].trim();
  const day = new Date(`${date}T12:00:00Z`);
  const post = { date, title: field('title'), summary: field('summary'), path: `/news/${slug}`, file: `news/${slug}.html`, day, text };
  if (!slug || Number.isNaN(day.getTime()) || !post.title || !post.summary) throw new Error(`news/${file} needs a name like 2026-12-26-some-words.md, and a title and summary at the top.`);
  return post;
});
const paths = posts.map((p) => p.path);
if (new Set(paths).size < paths.length) throw new Error('Two news posts have the same words in their file name.');

const when = (p) => `<time datetime="${p.date}">${p.day.toLocaleDateString('en-CA', { dateStyle: 'long', timeZone: 'UTC' })}</time>`;
const list = (some, level) => `<ul class="posts">${some.map((p) => `<li>${when(p)}<${level}><a href="${p.path}">${esc(p.title)}</a></${level}><p>${esc(p.summary)}</p></li>`).join('')}</ul>`;

rmSync(here('dist'), { recursive: true, force: true });
mkdirSync(here('dist/news'), { recursive: true });
cpSync(here('public'), here('dist'), { recursive: true });

const pages = {
  'index.html': {
    path: '/',
    title: 'Resilient Networks: ready together, even with no signal',
    description: 'A calm, simple phone app that helps households and neighbourhoods get ready for emergencies, get through them, and recover together. It works with no signal.',
    body: readFileSync(here('home.html'), 'utf8').replace('<!-- news -->', () => list(posts.slice(0, 3), 'h3')),
    kind: 'home',
  },
  'privacy.html': { path: '/privacy', title: 'Privacy policy | Resilient Networks', description: 'What the Resilient Networks app keeps on your phone, what reaches our server, and how to delete it.', body: fromDocs('privacy-policy.md'), kind: 'doc' },
  'help.html': { path: '/help', title: 'Help and contact | Resilient Networks', description: 'Common questions about the Resilient Networks app, and how to reach us.', body: fromDocs('support.md'), kind: 'doc' },
  'news.html': { path: '/news', title: 'News | Resilient Networks', description: 'What is new with the Resilient Networks app.', body: `<article><h1>News</h1>${posts.length ? list(posts, 'h2') : '<p>Nothing yet.</p>'}<p class="feed"><a href="/news.xml">Follow with a news reader (RSS)</a></p></article>`, kind: 'doc' },
  ...Object.fromEntries(posts.map((p) => [p.file, { path: p.path, title: `${p.title} | Resilient Networks`, description: p.summary, body: `<article>${when(p)}<h1>${esc(p.title)}</h1>${marked.parse(p.text)}<p class="feed"><a href="/news">All news</a></p></article>`, kind: 'doc' }])),
  '404.html': { path: '/', title: 'Page not found | Resilient Networks', description: 'This page does not exist.', body: '<article><h1>Page not found</h1><p>This page may have moved. Go to the <a href="/">home page</a> or <a href="/help">help and contact</a>.</p></article>', kind: 'doc' },
};
for (const [file, p] of Object.entries(pages)) writeFileSync(here(`dist/${file}`), page(p));

writeFileSync(here('dist/robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(here('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/news', ...paths, '/privacy', '/help'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`);
writeFileSync(here('dist/news.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Resilient Networks news</title><link>${SITE}/news</link><description>What is new with the Resilient Networks app.</description>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}${p.path}</link><guid>${SITE}${p.path}</guid><pubDate>${p.day.toUTCString()}</pubDate><description>${esc(p.summary)}</description></item>`).join('\n')}
</channel></rss>
`);
console.log(`Built ${Object.keys(pages).length} pages.`);

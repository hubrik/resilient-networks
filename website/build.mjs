// Builds the website into dist/. The privacy policy and help pages come from
// docs/, so the site, the app and the App Store all show the same words.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { marked } from 'marked';

const here = (path) => new URL(path, import.meta.url);
const SITE = 'https://resilientnetworks.org';
const REPO = 'https://github.com/hubrik/resilient-networks';
const MARK = '<path d="M6 184L6 80C6 0 135 0 141 58C128 58 115 62 106 68C97 40 41 43 41 80L41 184Z"/><path d="M78 184L78 123C78 44 194 44 194 123L194 184L162 184L162 123C162 85 110 85 110 123L110 184Z"/>';

/** Where links between the docs go on the site. Anything else in docs/ is on GitHub. */
const PAGES = { 'privacy-policy.md': '/privacy', 'support.md': '/help' };

const page = ({ path, title, description, body, kind }) => `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="theme-color" content="#0c3a5b">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body class="${kind}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="name" href="/"><svg viewBox="0 8 200 184" aria-hidden="true">${MARK}</svg>Resilient Networks</a>
<nav aria-label="Main"><a href="/#how">How it works</a><a href="/privacy">Privacy</a><a href="/help">Help</a></nav>
</header>
<main id="main">
${body}
</main>
<footer>
<p class="danger"><strong>In danger? Call 911 or your local emergency number.</strong> Always follow official alerts and orders. The app and this website don't replace them.</p>
<nav aria-label="Footer"><a href="/privacy">Privacy policy</a><a href="/help">Help and contact</a><a href="${REPO}">Source code</a></nav>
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

rmSync(here('dist'), { recursive: true, force: true });
mkdirSync(here('dist'));
cpSync(here('public'), here('dist'), { recursive: true });

const pages = {
  'index.html': {
    path: '/',
    title: 'Resilient Networks: ready together, even with no signal',
    description: 'A calm, simple phone app that helps households and neighbourhoods get ready for emergencies, get through them, and recover together. It works with no signal.',
    body: readFileSync(here('home.html'), 'utf8'),
    kind: 'home',
  },
  'privacy.html': { path: '/privacy', title: 'Privacy policy | Resilient Networks', description: 'What the Resilient Networks app keeps on your phone, what reaches our server, and how to delete it.', body: fromDocs('privacy-policy.md'), kind: 'doc' },
  'help.html': { path: '/help', title: 'Help and contact | Resilient Networks', description: 'Common questions about the Resilient Networks app, and how to reach us.', body: fromDocs('support.md'), kind: 'doc' },
  '404.html': { path: '/', title: 'Page not found | Resilient Networks', description: 'This page does not exist.', body: '<article><h1>Page not found</h1><p>This page may have moved. Go to the <a href="/">home page</a> or <a href="/help">help and contact</a>.</p></article>', kind: 'doc' },
};
for (const [file, p] of Object.entries(pages)) writeFileSync(here(`dist/${file}`), page(p));

writeFileSync(here('dist/robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(here('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/privacy', '/help'].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`);
console.log(`Built ${Object.keys(pages).length} pages.`);

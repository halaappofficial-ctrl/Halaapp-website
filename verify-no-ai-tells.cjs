#!/usr/bin/env node
// verify-no-ai-tells.cjs - the patterns that make a website read as machine-made, counted, per page.
// Source list: three widely shared design critiques (Dec 2026) merged into one list. Each tell is a
// mechanical test over the served HTML and its inline CSS. A tell that needs eyes (plastic AI art,
// "headline for anyone") is not here; it is checked on the rendered page.
// Usage: node verify-no-ai-tells.cjs [files...]   (default: every top-level *.html)
//        --report  prints counts and exits 0; without it, any count above its limit fails.
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const REPORT = args.includes('--report');
let files = args.filter((a) => !a.startsWith('--'));
if (!files.length) files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.html') && !f.startsWith('_')).map((f) => path.join(__dirname, f));

// [name, regex over the whole file, limit]. Limits are 0 unless the pattern has a legitimate use.
const TELLS = [
  ['em or en dash in text', /[—–]/g, 0],
  ['emoji', /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, 0],
  ['sparkle glyph or icon', /✨|sparkle/gi, 0],
  ['italic serif word in a heading', /<h[1-3][^>]*>[^<]*<(em|i)\b/gi, 0],
  ['serif display font (Instrument Serif, Playfair...)', /Instrument Serif|Playfair|DM Serif|Fraunces/g, 0],
  ['Inter / Geist / Space Grotesk', /font-family:[^;}]*\b(Inter|Geist|Space Grotesk)\b/g, 0],
  ['purple or violet', /#(7c3aed|8b5cf6|a855f7|6d28d9|9333ea|6366f1|4f46e5)\b|violet|purple/gi, 0],
  ['gradient text (headline gradient)', /background-clip:\s*text|-webkit-background-clip:\s*text/g, 0],
  ['linear/radial gradient fill', /(linear|radial|conic)-gradient\(/g, 3],
  ['glow shadow (coloured, blurred > 20px)', /-?\d+(?:px)? -?\d+(?:px)? (2[1-9]|[3-9]\d|\d{3})px(?: -?\d+px)? rgba\((?!0,\s*0,\s*0)(?!255,\s*255,\s*255,\s*\.0)/g, 0],
  ['glass blur (backdrop-filter)', /backdrop-filter/g, 1],
  ['blur orb (filter: blur on a decoration)', /filter:\s*blur\(\s*([2-9]\d|\d{3})px/g, 0],
  ['dot grid background', /radial-gradient\([^)]*\b1px[^)]*\)[^;}]*background-size/g, 0],
  ['coloured left stripe', /border-left:\s*[2-9]px\s+solid/g, 0],
  ['pill above the headline (badge before h1)', /class="[^"]*(pill|badge|chip)[^"]*"[^<]*<\/[a-z]+>\s*<h1/gi, 0],
  ['pulsing dot', /@keyframes\s+(pulse|ping|blink)/g, 0],
  ['fade-in on scroll', /data-aos|class="[^"]*\b(reveal|fade-in|fade-up)\b/g, 0],
  ['arrow glyph on a button', /<(a|button)[^>]*class="[^"]*btn[^"]*"[^>]*>[^<]*(→|&rarr;|-&gt;)/g, 0],
  ['checkmark bullets', /✓|✔|&check;|class="[^"]*check-list/g, 0],
  ['middle dot between words', /·|&middot;|•|&bull;/g, 0],
  ['three identical icon cards (feat-icon / icon tile)', /class="[^"]*(feat-icon|card-icon|icon-tile)/g, 0],
  ['the word "real" as a selling word', /\b(real|quiet|seamless|leverage|unlock|elevate|empower|effortless|game-changing)\b(?![^<]*>)/gi, 0],
  ['eyebrow label above headings', /class="[^"]*\beyebrow\b/g, 0],
  ['numbered sections (01 02 03)', />\s*0[1-9]\s*</g, 0],
  ['hover lift (translateY on hover)', /:hover[^{]*\{[^}]*translateY\(-/g, 0],
  ['animated arrow', /@keyframes\s+\w*(arrow|nudge|bounce)\w*/gi, 0],
  ['big radius (>= 20px, not a circle or pill)', /border-radius:\s*(2\d|3[0-57-9])px/g, 0],
  // A 999px pill is fine on a button; on a block with real vertical padding it draws an oval that clips its own text
  // (download, invite and guides cards, 2026-12-23). The size check above exempts pills, so this one closes the gap.
  ['pill radius on a padded block (draws an oval)', /\{[^}]*?(border-radius:\s*(999|9999)px[^}]*padding:\s*(2[4-9]|[3-9]\d|\d{3})px|padding:\s*(2[4-9]|[3-9]\d|\d{3})px[^}]*border-radius:\s*(999|9999)px)[^}]*\}/g, 0],
];

const PROVE = args.includes('--prove');
const unknown = args.filter((a) => a.startsWith('--') && !['--report', '--prove'].includes(a));
if (unknown.length) { console.log('FAIL: unknown flag ' + unknown.join(' ')); process.exit(2); }
const clean = (raw) => raw.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(-webkit-)?mask-image:[^;}]*/g, '').replace(/repeating-linear-gradient\(/g, 'dashes(').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '').replace(/\breal[- ]time\b/gi, 'live');
const kinds = (raw) => TELLS.filter(([, re, limit]) => (clean(raw).match(re) || []).length > limit).map(([n]) => n);
if (PROVE) {
  // Each break puts one tell back into the clean home page; the check must name exactly that tell.
  const home = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  if (kinds(home).length) { console.log('FAIL PROVE: index.html is not clean to start from'); process.exit(1); }
  const add = (html) => home.replace('</body>', html + '</body>');
  const css = (rule) => home.replace('</style>', rule + '</style>');
  const BREAKS = [
    ['em or en dash in text', add('<p>fast \u2014 safe</p>')],
    ['emoji', add('<p>Fast \u{1F680}</p>')],
    ['italic serif word in a heading', add('<h2>Move <em>freely</em></h2>')],
    ['gradient text (headline gradient)', css('.x{background-clip:text}')],
    ['glow shadow (coloured, blurred > 20px)', css('.x{box-shadow:0 10px 40px rgba(92,181,88,.4)}')],
    ['coloured left stripe', css('.x{border-left:3px solid #5CB558}')],
    ['pulsing dot', css('@keyframes pulse{to{opacity:0}}')],
    ['fade-in on scroll', add('<div class="reveal">x</div>')],
    ['arrow glyph on a button', add('<a class="btn" href="/">Go &rarr;</a>')],
    ['checkmark bullets', add('<p>\u2713 done</p>')],
    ['middle dot between words', add('<p>a &middot; b</p>')],
    ['eyebrow label above headings', add('<div class="eyebrow">x</div>')],
    ['numbered sections (01 02 03)', add('<div>01</div>')],
    ['hover lift (translateY on hover)', css('.x:hover{transform:translateY(-4px)}')],
    ['big radius (>= 20px, not a circle or pill)', css('.x{border-radius:24px}')],
    ['pill radius on a padded block (draws an oval)', css('.x{border-radius:999px;padding:36px 32px}')],
    ['the word "real" as a selling word', add('<p>Real people.</p>')],
  ];
  let ok = 0;
  for (const [name, page] of BREAKS) {
    const k = kinds(page);
    if (k.includes(name)) ok++; else console.log(`  FAIL PROVE: "${name}" stayed green`);
  }
  console.log(`  PROVE: ${ok}/${BREAKS.length} breaks turn the check red`);
  if (ok !== BREAKS.length) process.exit(1);
}

let failed = 0;
for (const f of files) {
  // Comments and JSON-LD are not seen by a visitor; the tells are about what is seen.
  const s = fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(-webkit-)?mask-image:[^;}]*/g, '').replace(/repeating-linear-gradient\(/g, 'dashes(').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '').replace(/\breal[- ]time\b/gi, 'live');
  const rows = [];
  for (const [name, re, limit] of TELLS) {
    const n = (s.match(re) || []).length;
    if (n > limit) rows.push(`  ${String(n).padStart(4)}  ${name} (limit ${limit})`);
  }
  if (rows.length) {
    failed++;
    console.log(`${REPORT ? 'TELLS' : 'FAIL'} ${path.basename(f)}: ${rows.length} kind(s)`);
    console.log(rows.join('\n'));
  }
}
const total = files.length;
if (!total) { console.log('FAIL: no pages to check'); process.exit(1); }
console.log(`AI TELLS: ${total - failed}/${total} pages clean${REPORT ? ' (report mode, exit 0)' : ''}`);
process.exit(failed && !REPORT ? 1 : 0);

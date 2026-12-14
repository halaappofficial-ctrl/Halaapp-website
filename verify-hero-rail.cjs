#!/usr/bin/env node
'use strict';

// -- verify-hero-rail -----------------------------------------------------------------------------
//
//   node verify-hero-rail.cjs           # exit 0 = the home page hero says who we are in a glance and every door works
//   node verify-hero-rail.cjs --prove   # also breaks each rule in memory and requires the check to go red
//
// THE RULE (2026-11-15): the hero is three words, one line and the vehicles. "Once someone's eyes land on any of our
// material they get to know who we are and what problems we are here to solve" - so the reading is capped, and the
// picture (the five vehicle sizes) carries the rest, each leading to the customer app or the driver app.
//
// What breaks it silently, and is therefore checked here:
//   1. (2026-12-14) The sliding stage is gone: the five sizes stand still in a grid, so its rules on autoplay, the
//      pause button and frames hidden before the script ran are retired, and rule 6 now holds that nothing in the
//      hero moves by itself. Each card keeps both doors (Book a move, I drive one) with their web- codes.
//   2. A store link without its web- code, or with a code middleware.js would reject (it allows [A-Za-z0-9_-]{1,32})
//      or file as a printed board (any code not starting with a known prefix reads as 'qr').
//   3. A picture that is not on disk, or a size that is not the app's (the five lines are the app's size picker,
//      mirrored in assets/lead-form.js; this compares the two so they cannot drift apart).
//   4. The words creeping back: the hero text (eyebrow, heading, line) stays within 25 words.
//   5. Book going anywhere but the web booking. It answers in production since 2026-11-16 (book.halamove.co.za,
//      200 with a valid certificate), so "Book a move" goes there and is never rewritten for computers (it works in
//      a browser); "or get the app" goes to /get, and computers to /download.
//   6. Nothing moves by itself: no motion tags, no autoplay, no motion library on the page.
//   8. The vehicle as drivers have it (2026-11-17). "drivers such as shaughn love to see there vehicles as they
//      have them either covered or with back cabin trailers", and the website shows what the apps and the booking page
//      show. Each size lists how it comes (open first, then covered and with a trailer): the backend's
//      CATEGORY_VARIANTS (src/constants/vehicleImages.js), mirrored in `vars` below. A size with one way to come has
//      no strip. Each picture is on disk as webp and jpg and carries a description.
//      Every picture's backdrop is pure white (255): the card blends pictures with multiply, so a backdrop of 253 (the
//      backend set's) shows as a faint box around the vehicle. Lift the white point when making a site copy.
//      This gate cannot decode a JPEG to check it; look at the render.
//   9. The vehicles come first (2026-11-24). Of a drawn four-station figure placed above the vehicles: "The
//      original design with vehicles images is better. Such details belong under a section of button of "guides"".
//      So the hero reads the heading and its line, then the vehicle stage, with nothing between them: no figure, no
//      list, no row of doors ahead of the pictures. How the platform works is told on the guides page.
//  10. The sizeless door: "Not sure of the size? Book in your browser" sits under the cards (never ahead of them),
//      goes to the web booking tagged web-hero, and "Get the app" sends a computer to /download.

const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const SIZES = [   // order = the app's TIER_ORDER; image = backend CATEGORY_IMAGE file; vars = backend CATEGORY_VARIANTS
  { code: 'sbak', name: 'Small Bakkie', img: 'half_ton', vars: ['half_ton', 'half_ton_canopy', 'half_ton_trailer'] },
  { code: 'lbak', name: 'Large Bakkie', img: 'one_ton', vars: ['one_ton', 'one_ton_canopy', 'double_cab_trailer'] },
  { code: 'van', name: 'Panel Van', img: 'panel_van', vars: ['panel_van'] },
  { code: '1t', name: '1 Ton Truck', img: 'dropside', vars: ['dropside', 'dropside_box', 'dropside_trailer'] },
  { code: '4t', name: '4 Ton Truck', img: 'box_truck', vars: ['box_truck'] },
];
const MAX_HERO_WORDS = 25;

function strip(html) { return html.replace(/<!--[\s\S]*?-->/g, ''); }

function check(html, leadForm) {
  const fails = [];
  const h = strip(html);
  const a = h.indexOf('id="hero"');
  const b = h.indexOf('</section>', a);
  if (a < 0 || b < 0) return ['the hero section is not found'];
  const hero = h.slice(h.lastIndexOf('<section', a), b);

  const r0 = hero.indexOf('id="hero-rail"');
  if (r0 < 0) return ['the vehicle rail is not in the hero'];
  const rail = hero.slice(r0);

  // 9. the vehicles come straight after the heading and its line
  const h1end = hero.indexOf('</h1>');
  const between = h1end < 0 ? '' : hero.slice(h1end, r0);
  if (h1end < 0 || h1end > r0) fails.push('the hero heading is not ahead of the vehicles');
  if (/<(ol|ul|figure|svg)[\s>]/.test(between)) fails.push('a figure or list sits between the heading and the vehicles; the vehicles come first, the steps live on the guides page');
  if (/<a [^>]*href=/.test(between)) fails.push('a door sits ahead of the vehicles; booking starts from the vehicle cards');

  // 2 + 3. five cards, in order, each with its picture, the app's line and both doors
  const cards = rail.split(/<li class="h-size"[^>]*>/).slice(1).map((c) => c.split('</li>\n   <li')[0]);
  if (cards.length !== SIZES.length) fails.push('the rail has ' + cards.length + ' cards, the app has ' + SIZES.length + ' sizes');
  const lines = {};
  // only the size picker's own rows (keyed by the app's tier codes); the file carries other lists of the same shape
  for (const m of leadForm.matchAll(/\['(bakkie_small|bakkie_large|panel_van|truck_1ton|truck_4ton)', '([^']+)', '([^']+)'\]/g)) {
    if (!(m[2] in lines)) lines[m[2]] = m[3];
  }
  SIZES.forEach((sz, i) => {
    const c = cards[i] || '';
    const name = (c.match(/<h3 class="h-name"><a [^>]*>([^<]+)<\/a>/) || [])[1];
    if (name !== sz.name) { fails.push('card ' + (i + 1) + ' is "' + name + '", expected "' + sz.name + '"'); return; }
    const fits = (c.match(/<p class="h-fits">([^<]+)<\/p>/) || [])[1] || '';
    const app = (lines[sz.name] || '').replace(/\.$/, '').split('. ')[0];
    if (!app) fails.push(sz.name + ': no line for this size in assets/lead-form.js');
    else if (fits !== app) fails.push(sz.name + ': the line "' + fits + '" is not the app\'s "' + app + '"');
    // A size line describes the load, never a home (2026-11-17, goods wording: HALA MOVE is the rail goods move on).
    if (/\b(home|homes|household|bedroom|one-bed|studio|house)\b/i.test(fits)) fails.push(sz.name + ': the line "' + fits + '" describes a home, not a load');
    for (const f of [480, 800, 1200, 1640].map((w) => sz.img + '.v1-' + w + '.webp').concat(sz.img + '.v1-1200.jpg')) {
      if (!c.includes('/images/vehicles/' + f)) fails.push(sz.name + ': does not use ' + f);
      else if (!fs.existsSync(path.join(ROOT, 'images', 'vehicles', f))) fails.push(sz.name + ': images/vehicles/' + f + ' is not on disk');
    }
    if (!/alt="[^"]{6,}"/.test(c)) fails.push(sz.name + ': the picture has no description');
    const book = (c.match(/class="h-book" href="([^"]+)"/) || [])[1] || '';
    const drive = (c.match(/class="h-drive" href="([^"]+)"/) || [])[1] || '';
    const want = [['Book a move', book, 'https://book.halamove.co.za/book/?s=web-hero-' + sz.code], ['I drive one', drive, '/drive?s=web-herod-' + sz.code]];
    for (const [label, got, exp] of want) {
      if (got !== exp) fails.push(sz.name + ': "' + label + '" goes to ' + (got || 'nowhere') + ', expected ' + exp);
      const code = (got.split('?s=')[1] || '');
      if (code && !/^[A-Za-z0-9_-]{1,32}$/.test(code)) fails.push(sz.name + ': code ' + code + ' would be rejected by middleware.js');
      if (code && !code.startsWith('web-')) fails.push(sz.name + ': code ' + code + ' would be filed as a printed board');
    }
    if (!/class="h-drive"[^>]*data-desk="\/download"/.test(c)) fails.push(sz.name + ': a computer would not be sent to /download');
    if (/class="h-book"[^>]*data-desk/.test(c)) fails.push(sz.name + ': a computer would be sent away from the web booking');
    if (!/class="h-book"[^>]*>Book a move<\/a>/.test(c)) fails.push(sz.name + ': the green button does not read "Book a move"');
    // 8. how the size comes: exactly its variants, in order, each picture on disk and described
    const vstrip = (c.match(/<ul class="h-vars"[^>]*>([\s\S]*?)<\/ul>/) || [])[1];
    const shown = vstrip ? [...vstrip.matchAll(/<img src="\/images\/vehicles\/([a-z_]+)\.v1-480\.jpg"/g)].map((m) => m[1]) : [];
    const wantVars = sz.vars.length > 1 ? sz.vars : [];
    if (shown.join(',') !== wantVars.join(',')) fails.push(sz.name + ': shows ' + (shown.join(', ') || 'no variants') + ', the backend lists ' + (wantVars.join(', ') || 'none'));
    if (vstrip) {
      for (const k of shown) {
        for (const f of [k + '.v1-480.webp', k + '.v1-480.jpg']) {
          if (!vstrip.includes('/images/vehicles/' + f)) fails.push(sz.name + ': the ' + k + ' picture does not use ' + f);
          else if (!fs.existsSync(path.join(ROOT, 'images', 'vehicles', f))) fails.push(sz.name + ': images/vehicles/' + f + ' is not on disk');
        }
      }
      const alts = (vstrip.match(/<img [^>]*alt="([^"]{6,})"/g) || []).length;
      if (alts !== shown.length) fails.push(sz.name + ': ' + (shown.length - alts) + ' variant picture(s) without a description');
    }
  });
  const first = (cards[0] || '').split('<ul class="h-vars"')[0];
  if (!/loading="lazy"/.test(cards.slice(1).join('')) || /loading="lazy"/.test(first)) {
    fails.push('the first picture must load at once and the rest lazily');
  }

  // 4. the reading stays short
  const words = hero.slice(0, r0).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;|·/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length > MAX_HERO_WORDS) fails.push('the hero reads ' + words.length + ' words, the cap is ' + MAX_HERO_WORDS);

  // 5. booking without the app: the sizeless door goes to the web booking, never rewritten for computers
  if (/href="[^"]*(\/order|\/post-a-job)[^"]*"/i.test(hero)) fails.push('a booking door other than book.halamove.co.za is in the hero');
  if (!/<a class="h-btn" href="https:\/\/book\.halamove\.co\.za\/book\/\?s=web-hero">/.test(rail)) fails.push('the sizeless "Book in your browser" door is missing or rewritten');
  if (!/href="\/get\?s=web-hero-app" data-desk="\/download"/.test(rail)) fails.push('"Get the app" is missing or would not send a computer to /download');

  // 6. nothing in the hero moves by itself (2026-12-14: the sliding stage, its autoplay and its dots are gone)
  if (/data-motion-hero-el|rail-play|setPlay\(|setInterval\(/.test(hero) || /motion\.min\.js|assets\/motion\.js/.test(html)) fails.push('something in the hero moves by itself again');

  // the desktop rewrite that sends a computer to /download still runs
  if (!/querySelectorAll\('\[data-desk\]'\)/.test(html)) fails.push('the script that sends a computer to /download is missing');
  return fails;
}

const html = read('index.html');
const leadForm = read('assets/lead-form.js');
const fails = check(html, leadForm);

let proveFails = [];
if (process.argv.includes('--prove')) {
  const breaks = [
    ['a station figure back above the vehicles', (s) => s.replace('<div class="h-sizes" id="hero-rail"', '<ol class="conn"><li><b>The store</b></li><li><b>The record</b></li></ol>\n  <div class="h-sizes" id="hero-rail"')],
    ['a row of doors ahead of the vehicles', (s) => s.replace('<div class="h-sizes" id="hero-rail"', '<div class="hero-doors"><a href="/drive?s=web-herod">I drive</a></div>\n  <div class="h-sizes" id="hero-rail"')],
    ['drop a web- code', (s) => s.replace('/drive?s=web-herod-van', '/drive?s=herod-van')],
    ['a code middleware rejects', (s) => s.replace('/drive?s=web-herod-4t', '/drive?s=web-herod-4t!')],
    ['a missing picture', (s) => s.split('box_truck.v1-1640.webp').join('box_truck.v9-1640.webp')],
    ['a line that is not the app\'s', (s) => s.replace('Enclosed and dry, for stock and appliances', 'Enclosed, for anything')],
    ['a card removed', (s) => s.replace(/   <li class="h-size">[\s\S]*?<\/li>\r?\n(?=   <li class="h-size">)/, '')],
    ['the words creep back', (s) => s.replace('You choose one, and your payment is held until the goods arrive.', 'You choose one, and your payment is held until the goods arrive. Eventually somebody sends you a number and you text a stranger.')],
    ['Book sent back to the stores', (s) => s.replace('href="https://book.halamove.co.za/book/?s=web-hero-sbak"', 'href="/get?s=web-hero-sbak"')],
    ['Book rewritten for computers', (s) => s.replace('href="https://book.halamove.co.za/book/?s=web-hero-van"', 'href="https://book.halamove.co.za/book/?s=web-hero-van" data-desk="/download"')],
    ['the sizeless browser door lost', (s) => s.replace('href="https://book.halamove.co.za/book/?s=web-hero">', 'href="/get?s=web-hero">')],
    ['Book relabelled', (s) => s.replace('no app needed">Book a move</a>', 'no app needed">Book</a>')],
    ['every picture loads at once', (s) => s.split('loading="lazy" decoding="async"').join('decoding="async"')],
    ['a carousel script back', (s) => s.replace('<section class="h-hero h-wrap" id="hero"', '<section class="h-hero h-wrap" id="hero" data-motion-hero-el="h1"')],
    ['the motion library back', (s) => s.replace('</head>', '<script defer src="assets/motion.js"></script>\n</head>')],
    ['the desktop rewrite gone', (s) => s.split("querySelectorAll('[data-desk]')").join("querySelectorAll('[data-nothing]')")],
    ['a covered picture dropped', (s) => s.replace(/<li><picture><source type="image\/webp" srcset="\/images\/vehicles\/one_ton_canopy[\s\S]*?<\/li>/, '')],
    ['the trailer picture missing from disk', (s) => s.split('half_ton_trailer.v1-480.jpg').join('half_ton_trailer.v9-480.jpg')],
    ['a variant without a description', (s) => s.replace('alt="A white one-ton bakkie with a canopy"', 'alt=""')],
    ['a strip on a size with one way to come', (s) => s.replace('<h3 class="h-name"><a href="/panel-van-hire-durban"', '<ul class="h-vars"><li><picture><img src="/images/vehicles/panel_van.v1-480.jpg" alt="A white panel van"></picture></li></ul><h3 class="h-name"><a href="/panel-van-hire-durban"')],
  ];
  for (const [label, mutate] of breaks) {
    const m = mutate(html);
    if (m === html) { proveFails.push('PROVE: "' + label + '" did not change the page (the break is stale)'); continue; }
    if (check(m, leadForm).length === 0) proveFails.push('PROVE: "' + label + '" stayed green');
  }
  console.log('  PROVE: ' + (breaks.length - proveFails.length) + '/' + breaks.length + ' breaks turn the check red');
}

fails.concat(proveFails).forEach((f) => console.log('  FAIL ' + f));
const total = SIZES.length;
console.log(fails.length || proveFails.length ? '  HERO RAIL: FAIL' : '  HERO RAIL: ' + total + '/' + total + ' sizes, every door and picture in place');
process.exit(fails.length || proveFails.length ? 1 : 0);

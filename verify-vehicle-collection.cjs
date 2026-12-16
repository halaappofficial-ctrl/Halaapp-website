#!/usr/bin/env node
'use strict';
// -- verify-vehicle-collection ---------------------------------------------------------------------------------------
//
//   node verify-vehicle-collection.cjs           # exit 0 = every card on /vehicles is a working choice
//   node verify-vehicle-collection.cjs --prove   # also breaks each rule in memory and requires the check to go red
//
// THE PAGE (2026-12-16): every vehicle a customer can book, in the pictures the apps and the booking page use. A row
// of vehicle pictures reads as options (2026-11-18: the app's Open / Canopy / Trailer pictures "are non responsive"),
// so each card here must BOOK what it shows: its size through the tag (s=web-fleet-<size>, backend book-tag.js
// sizeFromTag) and its kind through k= (kindFromSearch), as the backend's VARIANT_KIND names the picture.
//
// THE RULES
//   1. Every card links to the booking page with a web-fleet tag whose size suffix is the card's own group.
//   2. A card's k= is the kind its picture shows (KIND below, copied from backend src/constants/vehicleImages.js
//      VARIANT_KIND); a size with one picture carries no k=.
//   3. Every picture the card names exists at 480 and 720, as webp and jpg.
//   4. No colour is offered as a choice: colour is not bookable, so no swatch, no data-colour control, no "colour" button.
//   5. There are 12 cards, one per (size, kind) the booking page can keep, and no other pictures.
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;

const KIND = {
  half_ton: 'open', half_ton_canopy: 'covered', half_ton_trailer: 'trailer',
  one_ton: 'open', one_ton_canopy: 'covered', double_cab_trailer: 'trailer',
  dropside: 'open', dropside_box: 'covered', dropside_trailer: 'trailer',
  panel_van: null, box_truck: null, large_box_truck: null,
};
const GROUP = { sbak: 'Small Bakkie', lbak: 'Large Bakkie', van: 'Panel Van', '1t': '1 Ton Truck', '4t': '4 Ton Truck', '8t': '6 to 8 Ton Truck' };
const SIZE_OF_KEY = {
  half_ton: 'sbak', half_ton_canopy: 'sbak', half_ton_trailer: 'sbak',
  one_ton: 'lbak', one_ton_canopy: 'lbak', double_cab_trailer: 'lbak',
  dropside: '1t', dropside_box: '1t', dropside_trailer: '1t',
  panel_van: 'van', box_truck: '4t', large_box_truck: '8t',
};

function check(html, fileExists) {
  const fails = [];
  const cards = [...html.matchAll(/<a class="vcard" href="([^"]+)" aria-label="([^"]+)" data-key="([^"]+)" data-kind="([^"]*)">([\s\S]*?)<\/a>/g)];
  if (cards.length !== 12) fails.push(`expected 12 cards, found ${cards.length}`);
  const seen = new Set();
  for (const [, hrefRaw, label, key, dataKind, body] of cards) {
    const href = hrefRaw.replace(/&amp;/g, '&');
    if (!(key in KIND)) { fails.push(`${key}: not a bookable picture`); continue; }
    if (seen.has(key)) fails.push(`${key}: shown twice`);
    seen.add(key);
    let u;
    try { u = new URL(href); } catch (_) { fails.push(`${key}: bad link ${href}`); continue; }
    if (u.origin + u.pathname !== 'https://book.halamove.co.za/book/') fails.push(`${key}: link is not the booking page`);
    const tag = u.searchParams.get('s') || '';
    const suf = (tag.match(/^web-fleet-([a-z0-9]+)$/) || [])[1];
    if (suf !== SIZE_OF_KEY[key]) fails.push(`${key}: tag ${tag} names ${suf || 'no size'}, the picture is ${GROUP[SIZE_OF_KEY[key]]}`);
    const k = u.searchParams.get('k');
    if ((k || null) !== KIND[key]) fails.push(`${key}: k=${k} but the picture shows ${KIND[key] || 'one kind only'}`);
    if ((dataKind || null) !== KIND[key]) fails.push(`${key}: data-kind ${dataKind} disagrees`);
    if (!label.startsWith('Book a ' + GROUP[SIZE_OF_KEY[key]])) fails.push(`${key}: label "${label}" does not name its size`);
    const pics = [...body.matchAll(/\/images\/vehicles\/collection\/([a-z_]+)\.([a-z]+)\.v2-(480|720)\.(webp|jpg)/g)];
    if (!pics.length) fails.push(`${key}: no picture`);
    for (const [p, pk, col] of pics) {
      if (pk !== key) fails.push(`${key}: shows the picture of ${pk}`);
      for (const w of [480, 720]) for (const ext of ['webp', 'jpg']) {
        const f = `images/vehicles/collection/${key}.${col}.v2-${w}.${ext}`;
        if (!fileExists(f)) fails.push(`${key}: missing ${f}`);
      }
      void p;
    }
  }
  const drives = [...html.matchAll(/<a class="vdrive" href="([^"]+)" data-desk="([^"]+)">/g)];
  if (drives.length !== 6) fails.push(`expected 6 "I drive one" links, found ${drives.length}`);
  for (const [, href, desk] of drives) {
    if (!/^\/drive\?s=web-fleetd-(sbak|lbak|van|1t|4t|8t)$/.test(href)) fails.push(`"I drive one" goes to ${href}, not the driver app`);
    if (desk !== '/download') fails.push(`"I drive one" on a computer goes to ${desk}, not /download`);
  }
  if (drives.length && !/querySelectorAll\('a\[data-desk\]'\)\.forEach\(function \(a\) \{ a\.href = a\.getAttribute\('data-desk'\); \}\)/.test(html)) fails.push('no script sends a computer to data-desk; a desktop "I drive one" would open Google Play');
  if (/data-colou?r=|class="[^"]*swatch|>\s*(choose|pick) (a )?colou?r/i.test(html)) fails.push('a colour is offered as a choice; colour is not bookable');
  return [...new Set(fails)];
}

const file = path.join(ROOT, 'vehicles.html');
const html = fs.readFileSync(file, 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const fails = check(html, exists);

if (process.argv.includes('--prove')) {
  const first = (html.match(/<a class="vcard"[^>]*data-key="half_ton_canopy"[^>]*>/) || [''])[0];
  const breaks = [
    ['kind dropped from a canopy card', html.replace(first, first.replace('&amp;k=covered', ''))],
    ['wrong size tag', html.replace('s=web-fleet-lbak&amp;k=open', 's=web-fleet-sbak&amp;k=open')],
    ['a card removed', html.replace(/<li><a class="vcard"[\s\S]*?<\/li>/, '')],
    ['a colour swatch added', html.replace('<ul class="vgrid"', '<button data-colour="red">Red</button><ul class="vgrid"')],
    ['desktop swap removed', html.replace("a.href = a.getAttribute('data-desk');", '')],
  ];
  let red = 0;
  for (const [name, broken] of breaks) {
    const f = check(broken, exists);
    if (f.length) red++; else console.log('  PROVE FAIL: stayed green after', name);
  }
  const missing = check(html, (f) => !/double_cab_trailer/.test(f) && exists(f));
  if (missing.length) red++; else console.log('  PROVE FAIL: stayed green with a picture missing');
  console.log(`  prove: ${red}/6 breaks turned it red`);
  if (red !== 6) process.exit(1);
}

if (fails.length) { fails.forEach((f) => console.log('  FAIL ' + f)); console.log('VEHICLE COLLECTION: FAIL'); process.exit(1); }
console.log('VEHICLE COLLECTION: 12/12 cards book what they show');

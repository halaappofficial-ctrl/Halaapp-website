#!/usr/bin/env node
'use strict';

// -- verify-required-marks ------------------------------------------------------------------------
//
//   node verify-required-marks.cjs           # exit 0 = every field a visitor fills says whether it must be filled
//   node verify-required-marks.cjs --prove   # also breaks each rule in memory and requires the check to go red
//
// THE RULE (2026-11-10): "Mandatory fields should have an asterisk in red or any visible color that aligns with
// our premium design." A field that must be filled carries a red asterisk after its label (#FF4444, the apps'
// error red, the same mark as mobile components/RequiredMark.js); a field that may be skipped says "(optional)".
// A person should never be stopped by an error they could not see coming.
//
// WHAT IT HOLDS:
//   1. assets/lead-form.js (/quote and /business-transport-durban): every question is EITHER optional OR carries
//      a `req` message, never both and never neither, so the star never promises a check that is not made; the
//      label renderer gives the star to every non-optional question and "(optional)" to the rest; the consent box
//      carries the star; the stylesheet colours it #FF4444.
//   2. refund.html: every label in the bank-details form carries the star (all four fields are required).
//   3. (retired 2026-12-14: the homepage early-access form was removed. index.html is no longer exempt, so a
//      field added there fails check 5 until it is covered here.)
//   4. reset-password.html: both password boxes carry the star (both are required, and the page refuses a
//      password under 8 characters or two boxes that differ, which is what makes the stars true).
//   5. No OTHER page has a field a visitor fills in. A new form fails here until it is covered above.
//
// WHAT IT CANNOT DO: it reads source. Whether the star reads well beside each label is an on-screen check.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const COVERED = { 'refund.html': 1, 'reset-password.html': 1, 'track.html': 1 };

function between(src, a, b) {
  const i = src.indexOf(a);
  if (i < 0) return '';
  const j = src.indexOf(b, i + a.length);
  return j < 0 ? '' : src.slice(i, j + b.length);
}

// ---- 1. the shared lead form -----------------------------------------------------------------------
function checkLeadForm(js, css) {
  const fails = [];
  const start = js.indexOf("'use strict';");
  const stop = js.indexOf('var COPY = {');
  if (start < 0 || stop < 0) return ['lead-form.js: question set not found'];
  let qs;
  try {
    const ctx = { root: {} };
    vm.runInNewContext(js.slice(start, stop) + '\n;this.__Q = { DEMAND: DEMAND, FLEET: FLEET };', ctx);
    qs = ctx.__Q;
  } catch (e) {
    return ['lead-form.js: question set does not evaluate: ' + e.message];
  }
  let n = 0;
  for (const flow of ['DEMAND', 'FLEET']) {
    for (const step of qs[flow] || []) {
      for (const q of step.qs || []) {
        n++;
        const id = flow + '.' + q.key;
        if (q.type === 'consent') { if (!q.req) fails.push(id + ': the consent box has no req message'); continue; }
        if (!!q.optional === !!q.req) {
          fails.push(id + (q.optional ? ': optional AND has a req message' : ': neither optional nor checked (no req message)'));
        }
      }
    }
  }
  if (n === 0) fails.push('lead-form.js: zero questions read');

  const reqLine = (js.match(/^\s*var REQ = .*;$/m) || [''])[0];
  const labelLine = (js.match(/^\s*function label\(qd\) \{.*\}$/m) || [''])[0];
  const escFn = between(js, 'function esc(', '\n  }');
  if (!reqLine || !labelLine || !escFn) {
    fails.push('lead-form.js: REQ, label() or esc() not found');
  } else {
    try {
      const ctx = {};
      vm.runInNewContext(escFn + '\n' + reqLine + '\n' + labelLine + '\n;this.label = label;', ctx);
      const must = ctx.label({ label: 'Business name' });
      const may = ctx.label({ label: 'Your role', optional: true });
      if (!/class="lf-req"[^>]*>\s*\*<\/span>/.test(must)) fails.push('label(): a required question renders no red star');
      if (!/\(required\)/.test(must)) fails.push('label(): a required question gives screen readers no "(required)"');
      if (!/\(optional\)/.test(may) || /lf-req/.test(may)) fails.push('label(): an optional question is not marked "(optional)" alone');
    } catch (e) {
      fails.push('label() does not evaluate: ' + e.message);
    }
  }
  if (!/sentence \+ REQ/.test(js)) fails.push('lead-form.js: the consent box lost its star');
  if (!/--lf-req:#FF4444/i.test(css) || !/\.lf \.lf-req\{color:var\(--lf-req\)/.test(css)) {
    fails.push('lead-form.css: the star is not coloured #FF4444');
  }
  return fails;
}

// ---- 2. refund details -------------------------------------------------------------------------------
function checkRefund(html) {
  const fails = [];
  const form = between(html, '<form class="card hidden" id="form"', '</form>');
  if (!form) return ['refund.html: the bank-details form not found'];
  const labels = form.match(/<label\b[^>]*>[\s\S]*?<\/label>/g) || [];
  if (labels.length !== 4) fails.push('refund.html: expected 4 field labels, found ' + labels.length);
  for (const l of labels) {
    if (!/class="req"[^>]*>\s*\*<\/span>/.test(l) && !/\(optional\)/.test(l)) {
      fails.push('refund.html: "' + l.replace(/<[^>]+>/g, '').trim() + '" carries neither the star nor "(optional)"');
    }
  }
  if (!/\.req\{\s*color:#FF4444/i.test(html)) fails.push('refund.html: the star is not coloured #FF4444');
  return fails;
}

// ---- 4. password reset ---------------------------------------------------------------------------------
function checkResetPassword(html) {
  const fails = [];
  const form = between(html, '<form class="card" id="form"', '</form>');
  if (!form) return ['reset-password.html: the new-password form not found'];
  const labels = form.match(/<label\b[^>]*>[\s\S]*?<\/label>/g) || [];
  if (labels.length !== 2) fails.push('reset-password.html: expected 2 field labels, found ' + labels.length);
  for (const l of labels) {
    if (!/class="req"[^>]*>\s*\*<\/span>/.test(l)) {
      fails.push('reset-password.html: "' + l.replace(/<[^>]+>/g, '').trim() + '" carries no star');
    }
  }
  const fields = form.match(/<(input|select|textarea)\b[^>]*>/gi) || [];
  if (fields.length !== 2) fails.push('reset-password.html: expected 2 fields, found ' + fields.length + ' (a new one needs its own rule here)');
  if (!/if \(pw\.length < MIN/.test(html)) fails.push('reset-password.html: a short password is no longer refused, so the star lies');
  if (!/if \(pw !== pw2\)/.test(html)) fails.push('reset-password.html: two different passwords are no longer refused');
  if (!/\.req\{\s*color:#FF4444/i.test(html)) fails.push('reset-password.html: the star is not coloured #FF4444');
  return fails;
}

// ---- 4b. the trip page's receipt card (2026-12-23) -------------------------------------------------------
// "Got your goods?": the delivery code is required to say "I received them" (the page refuses anything but 4
// digits), "What happened?" is required to report a problem (a select always carries an answer), the note is
// optional. Three fields, each label says which it is.
function checkTrack(html) {
  const fails = [];
  const card = between(html, '<div class="card rc hidden" id="receipt">', '<p class="said"');
  if (!card) return ['track.html: the receipt card not found'];
  const labels = card.match(/<label\b[^>]*>[\s\S]*?<\/label>/g) || [];
  if (labels.length !== 3) fails.push('track.html: expected 3 field labels in the receipt card, found ' + labels.length);
  const star = (l) => /class="req"[^>]*>\s*\*<\/span>/.test(l);
  for (const l of labels) {
    const text = l.replace(/<[^>]+>/g, '').trim();
    if (/for="rc-note"/.test(l)) { if (!/\(optional\)/.test(l) || star(l)) fails.push('track.html: "' + text + '" must say "(optional)" and carry no star'); }
    else if (!star(l)) fails.push('track.html: "' + text + '" carries no star');
  }
  const fields = card.match(/<(input|select|textarea)\b[^>]*>/gi) || [];
  if (fields.length !== 3) fails.push('track.html: expected 3 fields in the receipt card, found ' + fields.length + ' (a new one needs its own rule here)');
  if (!/if \(c\.length !== 4\)/.test(html)) fails.push('track.html: a missing delivery code is no longer refused, so the star lies');
  if (!/\.req\{\s*color:#FF4444/i.test(html)) fails.push('track.html: the star is not coloured #FF4444');
  // The tip card (2026-12-23): one field, another amount, optional - its label says so and carries no star.
  const tipCard = (html.match(/<div class="card rc hidden" id="tip">[\s\S]*?\n    <\/div>\n/) || [''])[0];
  if (tipCard) {
    const tf = tipCard.match(/<(input|select|textarea)\b[^>]*>/gi) || [];
    if (tf.length !== 1) fails.push('track.html: expected 1 field in the tip card, found ' + tf.length + ' (a new one needs its own rule here)');
    const tl = (tipCard.match(/<label for="tip-other">[\s\S]*?<\/label>/) || [''])[0];
    if (!/\(optional\)/.test(tl) || star(tl)) fails.push('track.html: the tip amount must say "(optional)" and carry no star');
  }
  const outside = html.replace(card, '').replace(tipCard, '').match(/<(input|select|textarea)\b[^>]*>/gi) || [];
  if (outside.filter((t) => !/type="(hidden|range)"/i.test(t) && !/aria-hidden="true"/i.test(t)).length) fails.push('track.html: a field outside the receipt card is not covered');
  return fails;
}

// ---- 5. no uncovered form ------------------------------------------------------------------------------
function uncoveredForms(files) {
  const fails = [];
  for (const [name, html] of files) {
    if (COVERED[name]) continue;
    const fields = (html.match(/<(input|select|textarea)\b[^>]*>/gi) || [])
      .filter((t) => !/type="(hidden|range)"/i.test(t) && !/aria-hidden="true"/i.test(t));
    if (name === 'index.html') {
      const allowed = ['goods','other-vehicle'];
      for (const id of allowed) {
        const tag = fields.find(t => t.startsWith('<select ') && t.includes('id="'+id+'"'));
        if (!tag || /\brequired\b|aria-required/.test(tag) || !html.includes('<label for="'+id+'">')) {
          fails.push('index.html: the optional chooser '+id+' must be labelled and optional');
        }
      }
      // The item search (DEMAND22C a, 2026-12-24): optional, labelled, never required.
      const search = fields.find(t => t.startsWith('<input ') && t.includes('id="item-search"'));
      if (!search || /\brequired\b|aria-required/.test(search) || !html.includes('<label for="item-search"')) {
        fails.push('index.html: the item search must be labelled and optional');
      }
      if (fields.length !== allowed.length + 1) fails.push('index.html: unexpected form field');
      continue;
    }
    if (fields.length) fails.push(name + ': ' + fields.length + ' field(s) a visitor fills, not covered by this check');
  }
  return fails;
}

function runAll(src) {
  return [
    ['lead form', checkLeadForm(src.js, src.css)],
    ['refund details', checkRefund(src.refund)],
    ['password reset', checkResetPassword(src.reset)],
    ['trip page receipt', checkTrack(src.track)],
    ['other pages', uncoveredForms(src.pages)],
  ];
}

const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).map((f) => [f, read(f)]);
const SRC = {
  js: read('assets/lead-form.js'),
  css: read('assets/lead-form.css'),
  refund: read('refund.html'),
  index: read('index.html'),
  reset: read('reset-password.html'),
  track: read('track.html'),
  pages,
};

let total = 0;
let bad = 0;
for (const [name, fails] of runAll(SRC)) {
  total++;
  if (fails.length) { bad++; console.log('  FAIL ' + name); for (const f of fails) console.log('       ' + f); }
  else console.log('  ok   ' + name);
}

if (process.argv.includes('--prove')) {
  // Each mutation breaks one rule in memory; the check must go red on it, or the check is not a check.
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('mutation anchor gone: ' + a.slice(0, 50)); return s.replace(a, b); };
  const M = [
    ['the star taken off required questions', { js: (s) => swap(s, ": REQ); }", ": ''); }") }],
    ['a required question loses its check', { js: (s) => swap(s, "req: 'Choose how many deliveries you send in a normal week.' ", '') }],
    ['an optional question also checked', { js: (s) => swap(s, "{ key: 'role', type: 'chips', optional: true,", "{ key: 'role', type: 'chips', optional: true, req: 'x',") }],
    ['the consent star removed', { js: (s) => swap(s, 'sentence + REQ', 'sentence') }],
    ['the star recoloured', { css: (s) => swap(s, '--lf-req:#FF4444', '--lf-req:#A3A3A3') }],
    ['a refund label without the star', { refund: (s) => swap(s, 'Account number<span class="req" aria-hidden="true"> *</span>', 'Account number') }],
    ['a field added to the homepage', { pages: (p) => p.map(([n, h]) => [n, n === 'index.html' ? h + '<input type="email" name="e">' : h]) }],
    ['a reset label without the star', { reset: (s) => swap(s, 'Type it again<span class="req" aria-hidden="true"> *</span>', 'Type it again') }],
    ['a reset with no length check', { reset: (s) => swap(s, 'if (pw.length < MIN', 'if (false') }],
    ['a reset with no match check', { reset: (s) => swap(s, 'if (pw !== pw2)', 'if (false)') }],
    ['a receipt code label without the star', { track: (s) => swap(s, 'Delivery code<span class="req" aria-hidden="true"> *</span>', 'Delivery code') }],
    ['a receipt with no code check', { track: (s) => swap(s, 'if (c.length !== 4)', 'if (false)') }],
    ['a new page with a form', { pages: (p) => p.concat([['new.html', '<form><input type="text" name="x"></form>']]) }],
  ];
  let caught = 0;
  for (const [label, edits] of M) {
    const s = Object.assign({}, SRC);
    for (const k of Object.keys(edits)) s[k] = edits[k](s[k]);
    const red = runAll(s).some(([, f]) => f.length);
    console.log('  ' + (red ? 'red  ' : 'MISS ') + 'mutation: ' + label);
    if (red) caught++;
  }
  console.log('\n  MUTATIONS: ' + caught + '/' + M.length + ' caught');
  if (caught !== M.length) bad++;
}

console.log('\n  REQUIRED MARKS: ' + (total - Math.min(bad, total)) + '/' + total + (bad ? ' (FAIL)' : ''));
process.exit(bad ? 1 : 0);

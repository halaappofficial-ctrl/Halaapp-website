#!/usr/bin/env node
// The trip page's tip card (2026-12-23). A till customer follows her order on the receiver's link, so the trip page is
// how she tips. The card shows only when the server says this link may tip (the customer's and the receiver's links, a
// completed job); it pays through PayFast; it never says the tip arrived before the server says so. Backend rules:
// services/tips.js and routes/track.js (GET/POST /api/track/:token/tip).
// Run: node verify-track-tip.cjs   (exit 0 = every case holds)
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'track.html'), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (detail ? ' - ' + detail : '')); } }

check('the card exists, hidden until the server allows it', /<div class="card rc hidden" id="tip">/.test(src));
check('the card shows only when the server says can_tip', /var show = !!\(s && s\.can_tip\);/.test(src));
check('the page asks only once the goods are delivered', /v\.status\.key !== 'delivered'\) return;/.test(src));
check('the page asks at most once a minute', /Date\.now\(\) - tipAskedAt < 60000/.test(src));
check('it reads and posts the tip endpoint of this link only', (src.match(/fetch\(API \+ token \+ '\/tip'/g) || []).length === 2);
check('a link the server refuses (404) stops asking', /res\.status === 404\) \{ tipState = \{ can_tip: false, final: true \}/.test(src));
check('an amount outside the limits or with part cents is never sent', /amt < min \|\| amt > max \|\| Math\.round\(amt \* 100\) !== amt \* 100/.test(src));
check('paying opens the PayFast link the server returned', /window\.location\.href = r\.j\.payment_url/.test(src));
check('thanks names the amount only when the server says it was paid', /if \(s\.tipped\) \{/.test(src) && /received your ' \+ rands\(s\.tipped_total\)/.test(src));
check('the fee is said before paying', /less PayFast's card fee/.test(src));
check('the reply is announced to screen readers', /id="tip-said" role="status" aria-live="polite"/.test(src));
check('nothing about the tip is kept in storage or the address', !/localStorage|sessionStorage|history\.(push|replace)State/.test(src));

const total = pass + fail;
console.log((fail ? 'TRACK TIP: FAIL ' : 'TRACK TIP: PASS ') + pass + '/' + total);
process.exit(fail || total === 0 ? 1 : 0);

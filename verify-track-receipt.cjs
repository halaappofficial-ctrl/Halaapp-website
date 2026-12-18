#!/usr/bin/env node
// The trip page's receipt card (2026-12-18). "I received it" goes only with the delivery code typed on the page; a
// problem needs no code; the code is never kept on the page or put in the address; the card shows only when the server
// says this link may report (customer and receiver links, once the goods are on the way). Backend rules:
// services/deliveryReceipt.js. Behaviour was driven in a real browser against a stubbed API the day it was written.
// Run: node verify-track-receipt.cjs   (exit 0 = every case holds)
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'track.html'), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (detail ? ' - ' + detail : '')); } }

check('the card exists, hidden until the server allows it', /<div class="card rc hidden" id="receipt">/.test(src));
check('the card follows the server flag can_report_receipt', /\$\('receipt'\)\.classList\.toggle\('hidden', v\.can_report_receipt !== true\)/.test(src));
check('the rule is said before the code is asked for', /Check them first\. Then type the delivery code/.test(src));
check('received sends the typed code with outcome received_ok', /rcSend\(\{ outcome: 'received_ok', code: c \}\)/.test(src));
check('a code that is not four digits is never sent', /if \(c\.length !== 4\) return rcSay/.test(src));
check('the typed code is cleared after sending', /\$\('rc-code'\)\.value = '';/.test(src));
check('a problem is sent with no code', /rcSend\(\{ outcome: \$\('rc-outcome'\)\.value, note:/.test(src) && !/rc-outcome'\)\.value, code/.test(src));
check('it posts to the receipt endpoint of this link only', /fetch\(API \+ token \+ '\/receipt'/.test(src));
check('the code is never written to storage or the address', !/localStorage|sessionStorage|history\.(push|replace)State/.test(src));
check('every problem the backend knows is offered', ['not_received', 'missing_items', 'damaged', 'wrong_items', 'partial', 'other']
  .every((o) => src.includes('<option value="' + o + '">')));
check('the code field does not autofill', /id="rc-code" inputmode="numeric" pattern="\[0-9\]\*" maxlength="4" autocomplete="off"/.test(src));
check('the reply is announced to screen readers', /id="rc-said" role="status" aria-live="polite"/.test(src));

const total = pass + fail;
console.log((fail ? 'TRACK RECEIPT: FAIL ' : 'TRACK RECEIPT: PASS ') + pass + '/' + total);
process.exit(fail || total === 0 ? 1 : 0);

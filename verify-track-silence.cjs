#!/usr/bin/env node
// The trip page says what the driver's location really tells us (2026-12-18). Pings arrive when the phone moves, and
// phones sometimes stop sending while driving, so an old fix proves nothing either way. The line is never an alarm and
// never blames the driver: live, quiet (we last saw him N min ago, the trip is still on, Help is there) or unseen.
// Run: node verify-track-silence.cjs   (exit 0 = every case holds)
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'track.html'), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (detail ? ' - ' + detail : '')); } }

const m = src.match(/function seenLine\([\s\S]*?\r?\n  \}\r?\n/);
check('track.html defines seenLine()', !!m);
let seenLine = null;
if (m) { try { seenLine = new Function(m[0] + '\nreturn seenLine;')(); } catch (e) { check('seenLine() parses', false, e.message); } }
if (seenLine) {
  const live = seenLine({ state: 'live', minutes: 1 }, 'en_route');
  check('live reads live', live && live.text === "Driver's location is live" && !live.amber, JSON.stringify(live));
  const q = seenLine({ state: 'earlier', minutes: 17 }, 'en_route');
  check('earlier names the minutes', q && /last location update was 17 minutes ago/.test(q.text), JSON.stringify(q));
  check('earlier says the booking is still active', q && /Your booking is still active/.test(q.text));
  check('earlier says live tracking is unavailable', q && /Live tracking is temporarily unavailable/.test(q.text));
  check('quiet points to Help', q && /Help/.test(q.text));
  check('quiet never blames the driver', q && !/not moving|stopped|late|not coming/i.test(q.text), q && q.text);
  check('an earlier fix shows the amber dot, calm text', q && q.amber === true);
  const q1 = seenLine({ state: 'earlier', minutes: 1 }, 'en_route');
  check('one minute reads "1 minute"', q1 && /was 1 minute ago/.test(q1.text));
  const u = seenLine({ state: 'unseen', minutes: null }, 'en_route');
  check('unseen gives no minutes and says the booking is active', u && !/ago/.test(u.text) && /still active/.test(u.text), u && u.text);
  const done = seenLine({ state: 'earlier', minutes: 5 }, 'completed');
  check('a finished job never says the booking is active', done && !/still active/.test(done.text), done && done.text);
  check('no state, no line', seenLine(null, 'en_route') === null);
  check('arrived and loading need no location line', seenLine({ state: 'earlier', minutes: 30 }, 'arrived') === null && seenLine({ state: 'earlier', minutes: 30 }, 'loading') === null);
}
check('the old alarm wording is gone', !/location last updated/.test(src));
check('the page reads v.driver_seen', /v\.driver_seen/.test(src));
const total = pass + fail;
console.log((fail ? 'TRACK SILENCE: FAIL ' : 'TRACK SILENCE: PASS ') + pass + '/' + total);
process.exit(fail || total === 0 ? 1 : 0);

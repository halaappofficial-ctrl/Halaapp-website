#!/usr/bin/env node
'use strict';
// -- verify-track-frame -----------------------------------------------------------------------------------------------
//
//   node verify-track-frame.cjs           # exit 0 = the trip map frames again when what matters changes
//   node verify-track-frame.cjs --prove   # also breaks each rule in memory and requires the check to go red
//
// THE DEFECT (2026-12-16, a live trip, Durban Central to Umlazi): the trip page framed the map once and never again.
// The first answer carried no driver position, so the frame was pickup to drop-off; when the driver appeared ten
// seconds later the page kept that frame, and the customer saw the whole of Durban with the driver and the pickup in
// 37% of the map. Measured in a browser on the same shape: 39% before, 59% after.
//
// THE RULES
//   1. No one-shot flag: the frame is keyed (fittedFor) by what it shows, and the key names the driver, the next stop
//      and whether the road line is drawn, so each of those changing frames the map again.
//   2. A customer who drags the map keeps their view (dragstart sets userMoved, and the frame waits on it); re-centre
//      clears both, so one tap brings the frame back.
//   3. The map may use in-between zoom levels (isFractionalZoomEnabled), so the frame is tight, not the next level out.
//   4. Uber's trip screen (checked against its screenshots, 2026-12-16): street level around the car, never the city.
//      A driver more than 4 km from the next stop is framed with the next 2.5 km of road; within 4 km, both. The map
//      follows the car when it nears the edge of the view, and a far car is kept in the middle of it.
const fs = require('fs');
const path = require('path');

function check(html) {
  const fails = [];
  if (/\bfitted\s*=\s*(true|false)\b/.test(html) || /if\s*\(\s*!fitted\s*\)/.test(html)) fails.push('a one-shot "fitted" flag frames the map once and never again');
  const key = (html.match(/var fitKey = ([^;]+);/) || [])[1] || '';
  if (!key) fails.push('no fitKey: nothing tells the page that what it should frame has changed');
  else {
    if (!/\bdp\b/.test(key)) fails.push('fitKey does not change when the driver appears');
    if (!/next\.i/.test(key)) fails.push('fitKey does not change when the next stop changes');
    if (!/route_line/.test(key)) fails.push('fitKey does not change when the road line replaces the arc');
  }
  if (!/if \(\(fitKey !== fittedFor \|\| offView\) && !userMoved\)/.test(html)) fails.push('the frame does not wait on fitKey changing (or the car nearing the edge) and the customer not having dragged');
  if (!/var offView = !!bounds && !innerOf\(bounds\)\.contains\(ll\(dp\)\);/.test(html)) fails.push('the map does not follow the car when it nears the edge of the view');
  if (!/near \? legPath : roadAhead\(legPath, AHEAD_KM\)/.test(html) || !/var NEAR_KM = 4, AHEAD_KM = 2\.5;/.test(html)) fails.push('a far driver is framed with the whole leg (city view), not street level with the road ahead');
  if (!/if \(legPath && !near\) frame\.forEach\(function \(p\) \{ b\.extend\(ll\(\[2 \* dp\[0\] - p\[0\], 2 \* dp\[1\] - p\[1\]\]\)\); \}\);/.test(html)) fails.push('a far driver is not kept in the middle of the view');
  if (!/map\.addListener\('zoom_changed', function \(\) \{ if \(!fitting\) userMoved = true; \}\);/.test(html)) fails.push('a pinch zoom is undone by the next refit');
  const band = +((html.match(/\(ne\.lat\(\) - sw\.lat\(\)\) \* ([0-9.]+)/) || [])[1] || 1);
  if (!(band < 0.14)) fails.push('the follow band is wider than the frame padding: the map refits on every poll');
  if (!/fittedFor = fitKey;/.test(html)) fails.push('the frame does not record what it framed');
  if (!/addListener\('dragstart', function \(\) \{ userMoved = true; \}\)/.test(html)) fails.push('dragging the map does not stop the framing');
  if (!/addEventListener\('click', function \(\) \{ fittedFor = ''; userMoved = false;/.test(html)) fails.push('re-centre does not bring the frame back');
  if (!/isFractionalZoomEnabled: true/.test(html)) fails.push('whole zoom levels only: the frame snaps a level out');
  // 5. A route's stops can be told apart (c3f6562b, 2026-12-26): the server's marker code (P1, P2, D) is drawn, the
  //    title names the next stop "of N", and within the city the frame holds the stop after the next one.
  if (!/if \(p && p\.mark\) return String\(p\.mark\);/.test(html)) fails.push('the stop markers ignore the server code: a second pickup is drawn as "1"');
  if (!/v\.next_stop && v\.route && v\.route\.length > 2 \? v\.next_stop\.label/.test(html)) fails.push('the title does not name the next stop on a route');
  if (!/if \(after && kmBetween\(next\.ll, after\.ll\) <= NEAR_KM\) frame = frame\.concat\(\[after\.ll\]\);/.test(html)) fails.push('the stop after the next one is left off the screen even when it is close');
  return fails;
}

const html = fs.readFileSync(path.join(__dirname, 'track.html'), 'utf8');
const fails = check(html);

if (process.argv.includes('--prove')) {
  const breaks = [
    ['one-shot flag back', html.replace('if ((fitKey !== fittedFor || offView) && !userMoved) {', 'if (!fitted) {')],
    ['no follow', html.replace('var offView = !!bounds && !innerOf(bounds).contains(ll(dp));', 'var offView = false;')],
    ['city view for a far driver', html.replace('near ? legPath : roadAhead(legPath, AHEAD_KM)', 'legPath')],
    ['driver left out of the key', html.replace("var fitKey = dp && next ? ", "var fitKey = next ? ")],
    ['drag no longer respected', html.replace("map.addListener('dragstart', function () { userMoved = true; });", '')],
    ['re-centre no longer resets', html.replace("fittedFor = ''; userMoved = false;", "userMoved = false;")],
    ['car not centred', html.replace('if (legPath && !near) frame.forEach', 'if (false) frame.forEach')],
    ['pinch undone', html.replace("if (!fitting) userMoved = true;", '')],
    ['band wider than padding', html.replace('(ne.lat() - sw.lat()) * 0.06', '(ne.lat() - sw.lat()) * 0.18')],
    ['whole zoom levels', html.replace('isFractionalZoomEnabled: true', 'isFractionalZoomEnabled: false')],
    ['marker code ignored', html.replace('if (p && p.mark) return String(p.mark);', '')],
    ['title names no stop', html.replace('v.next_stop && v.route && v.route.length > 2 ? v.next_stop.label', 'false ? 1')],
    ['next-but-one stop off screen', html.replace('if (after && kmBetween(next.ll, after.ll) <= NEAR_KM) frame = frame.concat([after.ll]);', '')],
  ];
  let red = 0;
  for (const [name, broken] of breaks) {
    if (broken === html) { console.log('  PROVE FAIL: could not apply break:', name); continue; }
    if (check(broken).length) red++; else console.log('  PROVE FAIL: stayed green after', name);
  }
  console.log(`  prove: ${red}/${breaks.length} breaks turned it red`);
  if (red !== breaks.length) process.exit(1);
}

if (fails.length) { fails.forEach((f) => console.log('  FAIL ' + f)); console.log('TRACK FRAME: FAIL'); process.exit(1); }
console.log('TRACK FRAME: 13/13 rules hold');

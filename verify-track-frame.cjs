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
  if (!/if \(fitKey !== fittedFor && !userMoved\)/.test(html)) fails.push('the frame does not wait on fitKey changing and the customer not having dragged');
  if (!/fittedFor = fitKey;/.test(html)) fails.push('the frame does not record what it framed');
  if (!/addListener\('dragstart', function \(\) \{ userMoved = true; \}\)/.test(html)) fails.push('dragging the map does not stop the framing');
  if (!/addEventListener\('click', function \(\) \{ fittedFor = ''; userMoved = false;/.test(html)) fails.push('re-centre does not bring the frame back');
  if (!/isFractionalZoomEnabled: true/.test(html)) fails.push('whole zoom levels only: the frame snaps a level out');
  return fails;
}

const html = fs.readFileSync(path.join(__dirname, 'track.html'), 'utf8');
const fails = check(html);

if (process.argv.includes('--prove')) {
  const breaks = [
    ['one-shot flag back', html.replace('if (fitKey !== fittedFor && !userMoved) {', 'if (!fitted) {')],
    ['driver left out of the key', html.replace("var fitKey = dp && next ? ", "var fitKey = next ? ")],
    ['drag no longer respected', html.replace("map.addListener('dragstart', function () { userMoved = true; });", '')],
    ['re-centre no longer resets', html.replace("fittedFor = ''; userMoved = false;", "userMoved = false;")],
    ['whole zoom levels', html.replace('isFractionalZoomEnabled: true', 'isFractionalZoomEnabled: false')],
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
console.log('TRACK FRAME: 5/5 rules hold');

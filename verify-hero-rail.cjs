#!/usr/bin/env node
'use strict';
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
  { code: '8t', name: '6 to 8 Ton Truck', img: 'large_box_truck', vars: ['large_box_truck'] },
];
// Direction C replaces the timer with a user-controlled, progressively enhanced chooser.
const assert = require('node:assert/strict');
function verify(html,js) {
  const hero=html.match(/<section class="move"[^>]*>[\s\S]*?id="vehicle-driver"[^>]*>/)?.[0];
  assert(hero && !hero.includes('data-motion-hero-el'));
  const words=['h1','p class="lead"'].map(tag=>hero.split('<'+tag)[1].split('>').slice(1).join('>').split('</'+tag.split(' ')[0]+'>')[0]).join(' ');
  assert(words.replace(/<[^>]+>/g,'').trim().split(/\s+/).length<=25);
  assert(hero.includes('href="/johannesburg"')&&hero.includes('Durban'));
  assert(hero.includes('id="goods"') && hero.includes('id="vehicle-image"'));
  assert(hero.includes('<noscript><a href="/vehicles"'));
  const rows=[...hero.matchAll(/data-size="([^"]+)" data-label="([^"]+)" data-tip="([^"]+)" data-bodies="([^"]+)"/g)];
  assert.equal(rows.length,SIZES.length);
  const lead=read('assets/lead-form.js');
  SIZES.forEach(({code,name,img,vars},i)=>{
    const [,key,title,tip,json]=rows[i];
    assert.equal(key,code);
    assert(lead.includes(name),name);
    assert(tip.length>20 && title.length>5);
    const bodies=JSON.parse(json.replaceAll('&quot;','"'));
    assert.deepEqual(bodies.map(b=>b[1]),vars);
    for(const [label,file] of bodies){
      assert(label);
      for(const ext of ['webp','jpg'])assert(fs.existsSync(path.join(ROOT,'images/vehicles/'+file+'.v2-480.'+ext)),file);
    }
    for(const w of [480,800,1200])assert(fs.existsSync(path.join(ROOT,'images/vehicles/'+img+'.v2-'+w+'.webp')));
    for(const prefix of ['web-hero-','web-herod-'])assert(/^[A-Za-z0-9_-]{1,32}$/.test(prefix+code));
  });
  for(const text of ['alt="Small bakkie, Open"','half_ton.v2-1200.webp','/get?s=web-hero-sbak','/drive?s=web-herod-sbak','https://book.halamove.co.za/book/'])assert(hero.includes(text),text);
  assert(html.includes('src="/assets/vehicle-choice.js"'));
  for(const text of ['prefers-reduced-motion','!reduced.matches','/get?s=web-hero-','/drive?s=web-herod-','https://book.halamove.co.za/book/',"url.searchParams.set('k'",'pointercancel','pointerup','aria-pressed'])assert(js.includes(text),text);
  assert(!/setInterval|setTimeout|innerHTML/.test(js));
  assert(read('.githooks/pre-push').includes('verify-hero-rail.cjs'));
}
const h=read('index.html'),js=read('assets/vehicle-choice.js');
verify(h,js);
if(process.argv.includes('--prove')){
  for(const part of ['data-size="sbak"','data-label="Panel van"','half_ton_canopy','alt="Small bakkie, Open"','id="goods"','id="vehicle-image"','href="/johannesburg"','/get?s=web-hero-sbak','src="/assets/vehicle-choice.js"']){
    assert.throws(()=>verify(h.replaceAll(part,'broken'),js),'mutation '+part);
  }
  assert.throws(()=>verify(h.replace('What needs','long '.repeat(30)),js));
  for(const part of ['pointerup','!reduced.matches','/drive?s=web-herod-','https://book.halamove.co.za/book/'])assert.throws(()=>verify(h,js.replaceAll(part,'broken')));
  assert.throws(()=>verify(h,js+'setInterval()'));
}
console.log('PASS vehicle chooser, 6 sizes, 12 configurations');

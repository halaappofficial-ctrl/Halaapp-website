#!/usr/bin/env node
// The only public metrics here are rated deliveries, five-star ratings and completed deliveries.
'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const view=require('./assets/customer-record.js');
const now=Date.now(),sample={completed:21,rated:14,rated_five:13,as_of:new Date(now-1000).toISOString()};
function check(page,js){
  const record=page.match(/<div role="region" id="record"[^>]* hidden>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)?.[0];
  assert(record && !/\d/.test(record.replace(/<[^>]+>/g,'')));
  for(const key of ['rating-share','rating-label','rating-scope','rating-date']){
    assert(record.includes('id="'+key+'"></'));
    assert(js.includes("getElementById('"+key+"')"));
  }
  assert(page.includes('src="/assets/customer-record.js"'));
  for(const text of ["fetch('https://hala-backend-production.up.railway.app/api/public/record'",'setTimeout(checkAge','visibilitychange','pageshow','section.hidden=false','section.hidden=true','recordView(raw)','textContent=v.share'])assert(js.includes(text),text);
  assert(!/innerHTML|refunds|paid_up/.test(js));
  assert(read('.githooks/pre-push').includes('verify-record.cjs'));
}
const page=read('index.html'),js=read('assets/customer-record.js');
check(page,js);
assert.equal(view(sample,now).share,'13 of 14');
assert.equal(view(sample,now).expires,now+1199000);
assert.match(view(sample,now).scope,/21 completed deliveries.*14 received ratings/);
assert.equal(view({...sample,rated_five:0},now).share,'0 of 14');
assert.equal(view({...sample,rated:1,rated_five:1,completed:1},now).share,'1 of 1');
for(const k of Object.keys(sample)){
  for(const x of [undefined,null,false,-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'invalid'])assert.equal(view({...sample,[k]:x},now),null);
}
for(const data of [{rated:0,rated_five:0},{rated:22},{rated_five:15},{as_of:new Date(now-1200000).toISOString()},{as_of:new Date(now+1).toISOString()}])assert.equal(view({...sample,...data},now),null);
if(process.argv.includes('--prove')){
  for(const part of ['id="record"','id="rating-label"','id="rating-share"','src="/assets/customer-record.js"'])assert.throws(()=>check(page.replace(part,'bad'),js));
  assert.throws(()=>check(page.replace('id="rating-share">','id="rating-share">99'),js));
  for(const part of ['api/public/record','section.hidden=true','recordView(raw)','setTimeout(checkAge','textContent=v.share'])assert.throws(()=>check(page,js.replaceAll(part,'bad')));
}
console.log('PASS public record, freshness and count integrity');

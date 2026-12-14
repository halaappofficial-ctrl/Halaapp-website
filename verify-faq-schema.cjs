// Every question in a page's FAQPage structured data must also be shown on the page.
// Google's FAQ guidance requires the marked-up questions to be visible to the reader; the panel van
// page carried "Are the drivers verified?" in its data with no visible question until 14 Dec 2026.
// Run: node verify-faq-schema.cjs        (check)
//      node verify-faq-schema.cjs --prove (each break must turn the check red)
const fs = require('fs');
const norm = t => t.replace(/&rsquo;|&#8217;|’/g, "'").replace(/&amp;/g, '&').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
function check(files) {
  const bad = []; let total = 0;
  for (const [f, s] of files) {
    const visible = norm(s.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
    for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let j; try { j = JSON.parse(m[1]); } catch (e) { bad.push(f + ': structured data does not parse'); continue; }
      for (const node of [].concat(j['@graph'] || j)) {
        if (!node || node['@type'] !== 'FAQPage') continue;
        for (const q of node.mainEntity || []) { total++; if (!visible.includes(norm(q.name))) bad.push(f + ': "' + q.name + '" is in the data but not on the page'); }
      }
    }
  }
  return { bad, total };
}
const load = () => fs.readdirSync('.').filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(f, 'utf8')]);
if (process.argv.includes('--prove')) {
  const base = load(); const real = check(base);
  if (real.total === 0 || real.bad.length) { real.bad.forEach(x => console.log('FAIL', x)); console.log('PROVE: the real pages fail the check first'); process.exit(1); }
  let red = 0; const breaks = [];
  for (const [f, s] of base) {
    for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let j; try { j = JSON.parse(m[1]); } catch (e) { continue; }
      const node = [].concat(j['@graph'] || j).find(n => n && n['@type'] === 'FAQPage');
      if (!node || !node.mainEntity || !node.mainEntity.length) continue;
      const name = node.mainEntity[0].name;
      const body = s.slice(s.indexOf('</head>'));
      const changed = s.slice(0, s.indexOf('</head>')) + body.split(name).join('Something else').split(name.replace(/'/g, '&rsquo;')).join('Something else');
      breaks.push([f + ': first question hidden', base.map(([g, t]) => [g, g === f ? changed : t])]);
    }
  }
  for (const [name, files] of breaks) { if (check(files).bad.length) red++; else console.log('NOT CAUGHT:', name); }
  console.log('PROVE: ' + red + '/' + breaks.length + ' breaks turn the check red; real pages ' + real.total + '/' + real.total);
  process.exit(breaks.length > 0 && red === breaks.length ? 0 : 1);
}
const { bad, total } = check(load());
if (total === 0) { console.log('FAQ SCHEMA: no FAQ questions found - the check has nothing to check'); process.exit(1); }
bad.forEach(b => console.log('FAIL', b));
console.log('FAQ SCHEMA: ' + (total - bad.length) + '/' + total + ' marked-up questions are visible on their page');
process.exit(bad.length ? 1 : 0);

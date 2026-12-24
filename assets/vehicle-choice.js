/* Existing booking tag and body vocabulary. Size is a suffix of s.
   Preserve a visitor's explicit source. Never put an address or free text in a URL: only a category from #goods
   (?item=) and keys from ITEMS below (?items=) travel, and the booking page drops anything its catalogue does not know. */
(() => {
  'use strict';
  const root = document.querySelector('[data-move]');
  if (!root) return;
  const el = id => document.getElementById(id);
  const cards = [...root.querySelectorAll('[data-size]')];
  const input = el('goods');
  const display = el('vehicle-image');
  const compare = el('other-vehicle');
  const options = el('bodies');
  const kinds = ['open', 'covered', 'trailer'];
  // The booking catalogue's items (backend src/constants/itemCatalogue.js, served at /api/items/catalogue), with the
  // words customers used in their own load descriptions. A key the booking page does not know is dropped there.
  const ITEMS = [
    ['bed','Bed','bed,beds,double bed,queen bed,3/4 bed,three quarter bed,single bed,base,mattress'],['couch','Couch','couch,sofa,2 seater,3 seater,l shape,lounge suite,coach'],
    ['wardrobe','Wardrobe','wardrobe,wadrobe,cupboard'],['table_chairs','Table and chairs','table,dining table,chairs,desk'],
    ['drawers','Chest of drawers','chest of drawers,drawers,kist,pedestal,dresser'],['tv_stand','TV stand','tv stand,wall unit,stand,unit'],
    ['fridge','Fridge','fridge,double door fridge,bar fridge,freezer,chest freezer'],['washing_machine','Washing machine','washing machine,top loader,front loader'],
    ['stove','Stove','stove,2 plate stove,oven'],['microwave','Microwave','microwave'],
    ['tv','TV','tv,plasma,television'],['boxes','Boxes','boxes,box,big jim boxes'],
    ['bags','Bags','bags,black bags,bin packets,plastics,suitcase,clothes'],['cement','Cement','cement,simende'],
    ['roof_sheets','Roof sheets','roof sheets,thayela,roofing'],['timber','Timber and boards','timber,pine boards,boards,ply'],
    ['bricks','Bricks and blocks','bricks,blocks,sand,stone'],['tiles','Tiles','tiles'],
    ['store_order','Store order','store order,stock,cartons,wholesale,pallet'],['office_furniture','Office furniture','office desk,office chairs,office'],
    ['event_equipment','Event chairs and tables','tent,event chairs,catering,folding tables'],['car_parts','Car parts','engine,gearbox,tyres,bonnet,exhaust']
  ].map(([key,name,words])=>({key,name,words:words.split(',')}));
  const picked = [];
  let index = 0, body = 0, selected = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const files = name => '/images/vehicles/' + name + '.v2-';
  const label = n => cards[n].dataset.label;
  const variants = n => JSON.parse(cards[n].dataset.bodies);
  const desc = n => cards[n].dataset.tip;
  const labelBody = () => label(index) + ', ' + variants(index)[body][0];

  function paint(image, n, variant) {
    const [type, file] = variants(n)[variant];
    const src = files(file);
    image.alt = label(n) + ', ' + type;
    image.hidden = false;
    image.srcset = variant ? '' : src+'480.webp 480w, '+src+'800.webp 800w, '+src+'1200.webp 1200w';
    image.src = src+'480.webp';
  }
  display.addEventListener('error', () => {
    display.hidden = true;
    el('photo-error').hidden = false;
  });
  function pair() {
    const j = Number(compare.value);
    const candidate = cards[j];
    if (!candidate) return;
    el('first-title').textContent = labelBody();
    paint(el('first-photo'), index, body);
    paint(el('other-photo'), j, 0);
    el('first-advice').textContent = desc(index);
    el('other-advice').textContent = desc(j);
  }
  function handoff() {
    const code = cards[index].dataset.size;
    const url = new URL('https://book.halamove.co.za/book/');
    url.searchParams.set('s', 'web-hero-' + code);
    if (variants(index).length > 1) url.searchParams.set('k', kinds[body]);
    // The chosen item travels into booking and starts its description (book.js ITEM_START accepts these five only).
    const item = input.value;
    if (item) url.searchParams.set('item', item);
    if (picked.length) url.searchParams.set('items', picked.join(','));
    for (const a of root.querySelectorAll('[data-book]')) {
      a.href = url.href;
      if (!selected && a.classList.contains('hm-go')) {
        const any = new URL('https://book.halamove.co.za/book/');
        any.searchParams.set('s', 'web-hero-any');
        if (item) any.searchParams.set('item', item);
        if (picked.length) any.searchParams.set('items', picked.join(','));
        a.href = any.href;
        a.setAttribute('aria-label','Continue to booking');
        continue;
      }
      a.setAttribute('aria-label', 'Continue to booking with ' + labelBody());
    }
    el('vehicle-app').href = '/get?s=web-hero-' + code;
    el('vehicle-driver').href = '/drive?s=web-herod-' + code;
    el('picked').textContent = (selected ? 'Your choice' : 'Showing') + ' / ' + labelBody();
    root.dispatchEvent(new CustomEvent('movechange', { bubbles:true }));
  }
  function render(animate=true) {
    const choices = variants(index);
    el('vehicle-name').textContent = label(index);
    el('vehicle-number').textContent = '0' + (index+1) + ' / 06';
    cards.forEach((c,n) => c.setAttribute('aria-pressed', String(index===n)));
    el('photo-error').hidden = true;
    paint(display,index,body);
    if (animate && !reduced.matches && display.animate && display.getAnimations) {
      display.getAnimations().forEach(a=>a.cancel());
      display.animate([{opacity:.5},{opacity:1}],{duration:190,easing:'ease-out'});
    }
    el('vehicle-tip').textContent = choices[body][2] || desc(index);
    const restore = options.contains(document.activeElement);
    options.replaceChildren();
    choices.forEach(([name],i) => {
      const choice = document.createElement(choices.length===1 ? 'span':'button');
      choice.textContent = name;
      if (choices.length>1) {
        choice.type='button';
        choice.setAttribute('aria-pressed',String(i===body));
        choice.addEventListener('click',()=>{body=i;selected=true;render()});
      } else choice.className='m-single';
      options.append(choice);
    });
    if (restore) options.children[body].focus({preventScroll:true});
    for (const option of compare.options) option.disabled = Number(option.value)===index;
    if (+compare.value === index) compare.value = String([1,0,3,2,5,4][index]);
    pair();
    handoff();
  }
  function choose(n, reveal=false) {
    index=(n+cards.length)%cards.length;
    body=0;
    selected=true;
    render();
    if (reveal && matchMedia('(max-width:760px)').matches) {
      el('vehicles').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
      el('vehicle-name').focus({preventScroll:true});
    }
  }
  cards.forEach((card,i)=>card.addEventListener('click',()=>choose(i,true)));
  el('previous-size').onclick=()=>choose(index-1);
  el('next-size').onclick=()=>choose(index+1);
  el('use-other').onclick=()=>choose(+compare.value,true);
  compare.addEventListener('change',pair);
  const stage=el('photo-area');
  let start;
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){start=null;return}
    start=[e.clientX,e.clientY,e.pointerId];
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointercancel',()=>{start=null});
  stage.addEventListener('pointerup',e=>{
    if(!start || e.pointerId!==start[2])return;
    const dx=e.clientX-start[0],dy=e.clientY-start[1];
    start=null;
    if(Math.abs(dx)>44 && Math.abs(dx)>1.6*Math.abs(dy)) choose(index+(dx<0?1:-1));
  });
  input.onchange=()=>{
    const item=input.selectedOptions[0];
    el('advice').textContent=item.dataset.tip || '';
    const note=el('load-next');
    note.hidden=!item.value;
    note.textContent=item.value ? 'Add your '+item.value+' details in booking.':'';
    el('load-review').hidden=!item.value;
    el('load-review').textContent=item.value ? 'Check vehicle options for '+item.value:'';
    if (item.value && !selected) {
      const size=cards.findIndex(c=>c.dataset.size===item.dataset.start);
      if(size>=0){index=size;body=0;render()}
    }
    handoff();   // the booking link carries the item whether or not the vehicle moved
  };
  // ITEM SEARCH (DEMAND22C a): a tap adds a catalogue item; picked items start the booking's item list (?items=).
  const search = el('item-search'), hits = el('item-hits'), shelf = el('item-picked');
  const combo = hits.firstElementChild;   // "+ Fridge and bed", shown while nothing is typed
  const chip = (text, onClick, attrs={}) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.addEventListener('click', onClick);
    for (const k in attrs) b.setAttribute(k, attrs[k]);
    return b;
  };
  function drawPicked() {
    shelf.replaceChildren(...picked.map(k => {
      const it = ITEMS.find(i => i.key === k);
      return chip(it.name + ' \u00d7', () => { picked.splice(picked.indexOf(k), 1); drawPicked(); handoff(); }, { 'aria-label': 'Remove ' + it.name });
    }));
  }
  function pick(keys, start) {
    keys.forEach(k => { if (!picked.includes(k) && ITEMS.some(i => i.key === k)) picked.push(k); });
    if (start && !selected) { const size = cards.findIndex(c => c.dataset.size === start); if (size >= 0) { index = size; body = 0; render(); } }
    search.value = ''; drawHits(); drawPicked(); handoff();
  }
  function drawHits() {
    const q = search.value.trim().toLowerCase();
    if (q.length < 2) { hits.replaceChildren(combo); return; }
    const found = ITEMS.filter(i => i.words.some(w => w.includes(q) || q.includes(w))).slice(0, 6);
    hits.replaceChildren(...found.map(i => chip('+ ' + i.name, () => pick([i.key]))));
  }
  combo.addEventListener('click', () => pick(combo.dataset.items.split(','), combo.dataset.start));
  search.addEventListener('input', drawHits);
  // The booking form takes the vehicle, the body and the items (they start its item list). An item is a prompt, never a fit claim.
  root.querySelectorAll('[data-enhance]').forEach(n=>n.removeAttribute('inert'));
  render(false);
})();
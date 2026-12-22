/* The existing booking form takes one source. An explicit referral has priority.
   Never invent a partner suffix or pass free text into a booking URL. */
(() => {
  const incoming=new URLSearchParams(location.search).get('s');
  const first=window.HMAttribution?.read()?.s;
  const code=incoming || first;
  if(!code || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(code) || /^web-(hero|fleet|lp|home)-/.test(code))return;
  function preserve(){
    for(const link of document.querySelectorAll('a[href^="https://book.halamove.co.za/book/"]')){
      const url=new URL(link.href);
      if(!/^(?:web-|guides$)/.test(url.searchParams.get('s')||'')) continue;
      url.searchParams.set('s',code);
      link.href=url.href;
      if(link.hasAttribute('data-book'))link.setAttribute('aria-label','Continue to booking and confirm your vehicle');
    }
    for(const note of document.querySelectorAll('[data-source-note]')){
      note.hidden=false;
      note.textContent='Your referral link stays with you. Confirm the vehicle and body style in booking.';
    }
  }
  preserve();
  document.addEventListener('movechange',preserve);
})();
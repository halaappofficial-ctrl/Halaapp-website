/* The public view counts completed jobs and ratings given on those jobs. */
function recordView(r, now = Date.now()) {
  if (!r || !['completed','rated','rated_five'].every(k => Number.isSafeInteger(r[k]) && r[k]>=0)) return null;
  const time = typeof r.as_of==='string' ? Date.parse(r.as_of) : NaN;
  if (!Number.isFinite(time) || time>now || now-time>=1200000) return null;
  if (!r.rated || r.rated>r.completed || r.rated_five>r.rated) return null;
  const fmt = n => n.toLocaleString('en-ZA');
  return {
    share: fmt(r.rated_five)+' of '+fmt(r.rated),
    label: r.rated===1 ? 'customer rating was five stars' : 'customer ratings were five stars',
    scope: fmt(r.completed)+(r.completed===1?' completed delivery. ':' completed deliveries. ')+fmt(r.rated)+(r.rated===1?' received a rating.':' received ratings.'),
    time, expires:time+1200000
  };
}
if (typeof module!=='undefined') module.exports=recordView;
if (typeof document!=='undefined') {
  const section=document.getElementById('record');
  if(section && window.fetch) {
    let expiry=0;
    function checkAge(){if(Date.now()>=expiry)section.hidden=true}
    window.addEventListener('pageshow',checkAge);
    document.addEventListener('visibilitychange',checkAge);
    fetch('https://hala-backend-production.up.railway.app/api/public/record',{credentials:'omit'})
      .then(res=>res.ok?res.json():null).then(raw=>{
        const v=recordView(raw);
        if(!v)return;
        document.getElementById('rating-share').textContent=v.share;
        document.getElementById('rating-label').textContent=v.label;
        document.getElementById('rating-scope').textContent=v.scope;
        const date=document.getElementById('rating-date');
        date.dateTime=new Date(v.time).toISOString();
        date.textContent='Updated '+new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(v.time)+' SAST';
        expiry=v.expires;
        section.hidden=false;
        setTimeout(checkAge,Math.max(0,expiry-Date.now())+10);
      }).catch(()=>{section.hidden=true});
  }
}
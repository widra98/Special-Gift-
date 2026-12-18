const release = Date.parse('2026-12-18T13:00:00+01:00');
const message = 'So. Richard ist ja wohl schon lange nicht mehr nur ein Kunde. Das hat mich jetzt echt Zeit gekostet. Infos kommen später.';
const announcement = 'Uwe hat die Gruppe von „Kundenservice“ in „Elfen-Gang“ umbenannt.';

export class ElfenGang {
  constructor() {
    this.notice=document.getElementById('gangNotice');
    this.posts=['gangService','gangEinladung'].map(id=>document.getElementById(id));
    for(const post of this.posts) {
      const change=document.createElement('p');change.className='field-hint';change.textContent='18. Dezember · 13:00 Uhr · '+announcement;
      const bubble=document.createElement('article');bubble.className='elf-bubble';
      const who=document.createElement('strong');who.textContent='Uwe';
      const text=document.createElement('p');text.textContent=message;
      bubble.append(who,text);post.append(change,bubble);
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.draw();});
    window.addEventListener('pageshow',()=>this.draw());
  }
  route(view,state) {
    this.view=view;
    if(this.user?.id!==state?.me?.id) {
      this.serverTime=null;this.seen=false;
      if(state?.me){
        this.key='rq-elfengang-18:'+state.me.id;
        try{this.seen=localStorage.getItem(this.key)==='1';}catch{}
        navigator.serviceWorker?.getRegistration('./').then(r=>r?.update()).catch(()=>{});
      }
    }
    this.user=state?.me;
    const time=Date.parse(state?.server_now);
    if(Number.isFinite(time)&&time!==this.serverTime){
      this.serverTime=time;this.received=Date.now();
    }
    this.draw();
  }
  draw() {
    clearTimeout(this.timer);
    const remaining=this.user && Number.isFinite(this.serverTime)
      ? release-this.serverTime-Math.max(0,Date.now()-this.received) : Infinity;
    const active=remaining<=0;
    if(remaining>0 && Number.isFinite(remaining))this.timer=setTimeout(()=>this.draw(),Math.min(remaining+10,2147483647));
    const tile=document.getElementById('elfServiceTile');
    tile.dataset.gang=String(active);
    if(active)tile.hidden=false;
    for(const label of document.querySelectorAll('[data-gang-label]')){
      if(!label.dataset.original)label.dataset.original=label.textContent;
      label.textContent=active?label.dataset.gangLabel:label.dataset.original;
    }
    for(const post of this.posts)post.hidden=!active;
    const reading=this.view==='kundendienst'||this.view==='freundepost';
    if(active && reading && !document.hidden && !this.seen){
      this.seen=true;try{localStorage.setItem(this.key,'1');}catch{}
    }
    this.notice.hidden=!active || this.user?.person!=='richard' || this.seen || this.view==='freundepost';
  }
}

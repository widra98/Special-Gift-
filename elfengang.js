const release = Date.parse('2026-12-18T13:00:00+01:00');
const message = 'So. Richard ist ja wohl schon lange nicht mehr nur ein Kunde. Das hat mich jetzt echt Zeit gekostet. Infos kommen später.';
const announcement = 'Uwe hat die Gruppe von „Kundenservice“ in „Elfen-Gang“ umbenannt.';

export class ElfenGang {
  constructor(api) {
    this.api=api;
    this.hints=[];
    this.notice=document.getElementById('gangNotice');
    this.noticeText=this.notice.querySelector('strong');
    this.posts=['gangService','gangEinladung'].map(id=>document.getElementById(id));
    for(const post of this.posts) {
      const change=document.createElement('p');change.className='field-hint';change.textContent='18. Dezember · 13:00 Uhr · '+announcement;
      const bubble=document.createElement('article');bubble.className='elf-bubble';
      const who=document.createElement('strong');who.textContent='Uwe';
      const text=document.createElement('p');text.textContent=message;
      bubble.append(who,text);post.append(change,bubble);
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){this.draw();this.loadHints();}});
    window.addEventListener('online',()=>this.loadHints());
    window.addEventListener('pageshow',()=>this.draw());
  }
  route(view,state) {
    this.view=view;
    const changed=this.user?.id!==state?.me?.id;
    if(changed) {
      clearTimeout(this.hintTimer);this.request=null;this.hints=[];
      for(const post of this.posts)for(const item of post.querySelectorAll('[data-hint]'))item.remove();
      this.serverTime=null;this.seen=false;
      if(state?.me){
        this.key='rq-elfengang-18:'+state.me.id;
        try{this.seen=localStorage.getItem(this.key);}catch{}
        navigator.serviceWorker?.getRegistration('./').then(r=>r?.update()).catch(()=>{});
      }
    }
    this.user=state?.me;
    const time=Date.parse(state?.server_now);
    if(Number.isFinite(time)&&time!==this.serverTime){
      this.serverTime=time;this.received=Date.now();
    }
    this.draw();
    if(changed && this.user)this.loadHints();
  }
  async loadHints() {
    if(!this.user || document.hidden || this.request)return;
    const token=Symbol();this.request=token;clearTimeout(this.hintTimer);
    let delay=30000;
    try{
      const data=await this.api.rpc('rq_gang18_hinweise',{});
      if(this.request!==token)return;
      this.hints=data.post;
      for(const post of this.posts){
        for(const hint of this.hints){
          if(post.querySelector('[data-hint="'+hint.id+'"]'))continue;
          const bubble=document.createElement('article');bubble.className='elf-bubble';bubble.dataset.hint=hint.id;
          const who=document.createElement('strong');who.textContent='Uwe';
          const text=document.createElement('p');text.textContent=hint.text;
          const clock=document.createElement('time');clock.dateTime=hint.ab;
          clock.textContent=new Date(hint.ab).toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'})+' Uhr';
          bubble.append(who,text,clock);post.append(bubble);
        }
      }
      this.draw();
      delay=data.warte_ms===null?null:Math.max(100,data.warte_ms+30);
    }catch{ /* Bei Verbindungsfehlern die letzte empfangene Nachricht behalten. */ }
    finally{
      if(this.request===token){
        this.request=null;
        if(delay!==null)this.hintTimer=setTimeout(()=>this.loadHints(),Math.min(delay,2147483647));
      }
    }
  }
  draw() {
    clearTimeout(this.timer);
    const remaining=this.user && Number.isFinite(this.serverTime)
      ? release-this.serverTime-Math.max(0,Date.now()-this.received) : Infinity;
    const active=remaining<=0 || this.hints.length>0;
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
    const newest=this.hints.at(-1)?.id||'1';
    if(active && reading && !document.hidden && this.seen!==newest){
      if(newest!=='1'||!this.seen){
        this.seen=newest;try{localStorage.setItem(this.key,newest);}catch{}
      }
    }
    const alreadySeen=this.seen===newest || (newest==='1' && !!this.seen);
    this.noticeText.textContent=newest==='1'?'Uwe hat die Gruppe in „Elfen-Gang“ umbenannt.':'Uwe hat dir einen neuen Hinweis geschickt.';
    this.notice.hidden=!active || this.user?.person!=='richard' || alreadySeen || reading;
  }
}

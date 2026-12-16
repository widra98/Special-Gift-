const intro=[
  ['Trudchen','Herr Haschenz, vor der Tür steht seit zwanzig Minuten ein Mann. Er kratzt an der Scheibe und reagiert nicht, wenn ich ihn anspreche.'],
  ['Uwe','Dann mach halt nicht auf.'],
  ['Trudchen','Danke, Uwe. Was mach ich mit dem zweiten?'],
  ['Uwe','Was für ein zweiter?'],
  ['Trudchen','Der hat gerade von innen an die Scheibe geklopft.']
];
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
export class Notruf {
  constructor(api){
    this.api=api;
    this.root=document.getElementById('notrufChat');
    this.link=document.getElementById('notrufThread');
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&this.view)this.load();});
  }
  route(name,user){
    const view=user&&['notruf','kundendienst'].includes(name)?name:null;
    if(this.view===view&&this.uid===user?.id)return;
    clearTimeout(this.timer);this.version=(this.version||0)+1;
    this.view=view;this.uid=user?.id;this.link.hidden=true;
    this.root.replaceChildren();this.last=null;
    if(view)this.load();
  }
  async load(action='lesen'){
    if(!this.view)return;
    const version=++this.version;
    clearTimeout(this.timer);
    try{
      const data=await this.api.rpc('rq_notruf17',{aktion:action});
      if(version!==this.version)return;
      this.link.hidden=!data.frei;
      if(this.view==='notruf')this.render(data);
    }catch(err){
      if(version!==this.version||this.view!=='notruf')return;
      const p=node('p',err.message);p.setAttribute('role','alert');
      this.root.querySelector('[role=alert]')?.remove();this.root.append(p);
    }finally{
      if(version===this.version&&this.view)this.timer=setTimeout(()=>this.load(),15000);
    }
  }
  render(s){
    this.root.querySelector('[role=alert]')?.remove();
    if(this.last && JSON.stringify(this.last)===JSON.stringify(s))return;
    if(this.last===null){
      this.root.replaceChildren();
      if(s.frei)for(const [who,text] of intro){
        const p=node('p');p.append(node('strong',who+' '),document.createTextNode(text));this.root.append(p);
      }
    }
    if(!s.frei){this.root.textContent='Richard öffnet zuerst das Zombie-Türchen.';this.last=null;return;}
    for(const v of s.videos){
      if(this.root.querySelector('[data-hour="'+v.uhr+'"]'))continue;
      const section=node('article');section.className='panel';section.dataset.hour=v.uhr;
      const title=node('h2',v.uhr+' Uhr · '+v.titel);
      const player=node('video');player.controls=true;player.playsInline=true;player.preload='metadata';
      player.style.cssText='display:block;width:100%;max-width:360px;aspect-ratio:9/16;background:#0d1417;margin:auto;';
      player.setAttribute('aria-label',v.titel);player.src='./'+v.datei;
      section.append(title,player);this.root.append(section);
    }
    this.root.querySelector('[data-next]')?.remove();
    const foot=node('div');foot.dataset.next='';this.root.append(foot);
    if(s.letzte){foot.append(node('p','Trudchen: „'+s.letzte+'“'));}
    else if(s.couch&&s.richard){
      foot.append(node('h2','Einsatzbereit?'));
      const b=node('button','Wir sitzen auf der Couch');b.type='button';b.className='primary';
      b.onclick=async()=>{b.disabled=true;await this.load('couch');b.disabled=false;};foot.append(b);
    }else if(s.couch){foot.append(node('p','Richard kann jetzt bestätigen, dass ihr auf der Couch sitzt.'));}
    else {foot.append(node('p',s.videos.length===4?'Ab 20 Uhr geht es hier weiter.':'Nächste Übertragung um '+(12+s.videos.length*2)+' Uhr.'));}
    this.last=s;
  }
}

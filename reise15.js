import {vehicles,vehicleArt} from './reisemotive.js?v=20261215';
const names={richard:'Richard',kira:'Kira'};
const groups=['Fahrrad','Roller','Auto'];
function node(tag,text,cls){
 const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;
}
function tally(scores){
 const list=node('dl',null,'reise-stats');
 groups.forEach((g,i)=>list.append(node('dt',g),node('dd',scores[i])));
 return list;
}
export class Reisebuero{
 constructor(api){
  this.api=api;
  this.root=document.querySelector('#reiseSpiel');this.tile=document.querySelector('#reiseTile');
  this.ticket=0;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.refresh();});
  window.addEventListener('online',()=>this.refresh());
  this.timer=setInterval(()=>{
   if(document.hidden)return;
   if(this.view==='reise' && this.data?.phase!=='reise')this.refresh();
  },1600);
  setInterval(()=>{if(!document.hidden && this.view==='menu' && this.tile.hidden)this.refresh();},20000);
 }
 route(view,user){
  if(view===this.view && user?.id===this.user?.id)return;
  ++this.ticket;this.view=view;this.user=user;this.data=null;this.pending=false;
  this.root.replaceChildren();if(!user)this.tile.hidden=true;
  this.refresh();
 }
 refresh(){if(this.user && ['reise','menu'].includes(this.view) && !this.pending)this.request();}
 async request(aktion='lesen',daten={}){
  if(this.pending)return;
  const ticket=this.ticket;this.pending=true;
  try{
   const state=await this.api.rpc('rq_reise15',{aktion,daten:{rev:this.data?.rev,...daten}});
   if(ticket!==this.ticket)return;
   this.root.querySelector('[role=alert]')?.remove();
   this.tile.hidden=state.phase==='zu';
   if(this.data?.rev===state.rev)return;
   this.data=state;if(this.view==='reise')this.draw();
  }catch(error){
   if(ticket===this.ticket && this.view==='reise'){
    let msg=this.root.querySelector('[role=alert]');
    if(!msg){msg=node('p');msg.setAttribute('role','alert');this.root.append(msg);}
    msg.textContent=error.message;
   }
  }finally{if(ticket===this.ticket)this.pending=false;}
 }
 act(label,action,daten={}){
  const b=node('button',label,'reise-command');b.type='button';
  b.onclick=()=>this.move(action,daten);return b;
 }
 async move(action,daten){
  // A background read must not swallow a tap. Preserve the revision the player saw.
  const ticket=this.ticket,rev=this.data?.rev;
  if(this.moving===ticket)return;
  this.moving=ticket;
  try{
   while(this.pending && this.ticket===ticket)await new Promise(r=>setTimeout(r,40));
   if(ticket===this.ticket)await this.request(action,{...daten,rev});
  }finally{if(this.moving===ticket)this.moving=null;}
 }
 draw(){
  const s=this.data,b=node('article',null,'reise-box'),mine=this.user.person;
  this.root.replaceChildren(b);
  if(s.phase==='zu'){b.append(node('p','Richard öffnet zuerst das Urlaubstürchen.'));return;}
  if(s.phase==='start'){
   b.append(node('h2','Post aus dem Reisebüro'));
   const chat=node('div',null,'reise-dialog');
   for(const [who,text] of [['Trudchen','Herr Haschenz, ich habe Ihre Reiseunterlagen für Mallorca ordentlich auf dem Tisch ausgelegt.'],['Uwe','Mit den Bildern nach unten.'],['Trudchen','Es war mir wichtig, dass Sie mitmachen.']]){
    const p=node('p');p.append(node('strong',who),document.createTextNode(text));chat.append(p);
   }
   b.append(chat,node('p','Drei Runden, neun Paare pro Runde. Decke zwei gleiche Fahrzeuge auf. Wer ein Paar findet, darf noch einmal. Wer am Ende die meisten Paare hat, gewinnt.'));
   if(s.bereit.includes(mine))b.append(node('p','Du bist bereit. Ihr startet, sobald ihr beide hier seid.'));
   else b.append(this.act('Ich bin bereit','bereit'));
   return;
  }
  if(['spiel','rundenende'].includes(s.phase)){
   b.append(node('h2','Runde '+s.runde+' von 3'),node('p','Paare insgesamt · Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte));
   if(s.phase==='rundenende')b.append(node('p','Alle neun Paare sind gefunden.'),this.act('Runde '+(s.runde+1)+' starten','weiter'));
   else{
    const miss=s.offen.length===2,turn=s.zug===mine;
    const hint=miss?'Kein Paar. '+(turn?'Du bist jetzt dran.':names[s.zug]+' ist jetzt dran.'):
     turn?(s.offen.length?'Wähle die zweite Karte.':'Du bist dran. Decke eine Karte auf.') : names[s.zug]+' sucht ein Paar.';
    const status=node('p',hint);status.setAttribute('role','status');b.append(status);
    if(miss && turn)b.append(this.act('Karten wieder umdrehen','verdecken'));
   }
   const grid=node('div',null,'reise-grid');
   s.karten.forEach((v,i)=>{
    const seen=v!==null,owner=s.besitzer[i],card=node('button',null,'reise-card'+(seen?' face':'')+(owner?' claim':''));
    card.type='button';card.disabled=seen || s.zug!==mine || s.phase!=='spiel' || s.offen.length===2;
    card.setAttribute('aria-label','Karte '+(i+1)+(seen?' · '+vehicles[v]:' · verdeckt')+(owner?' · '+names[owner]:''));
    if(seen)card.append(vehicleArt(v),node('small',vehicles[v]));
    else card.append(node('span',String(i+1)));
    card.onclick=()=>this.move('karte',{platz:i+1});grid.append(card);
   });b.append(grid);return;
  }
  const scores=s.statistik,high=Math.max(...scores),top=groups.map((_,i)=>i).filter(i=>scores[i]===high);
  if(s.phase==='auswertung'){
   const winner=s.richardPunkte===s.kiraPunkte?'Gleichstand!':s.richardPunkte>s.kiraPunkte?'Richard gewinnt!':'Kira gewinnt!';
   b.append(node('h2',winner),node('p','Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte+' Paare'),node('h3','Richards gefundene Paare'));
   b.append(tally(scores));
   b.append(node('p',top.length===1?'Am häufigsten gefunden: '+groups[top[0]]+'.':'Gleichauf: '+top.map(i=>groups[i]).join(' und ')+'.'));
   b.append(mine==='richard'?this.act('Reisepost öffnen','auflösen'):node('p','Richard darf die Reisepost öffnen.'));return;
  }
  if(s.phase==='wahl'){
   b.append(node('h2','Richard hat die Wahl'),node('p','Deine häufigsten Gefährte liegen gleichauf. Mit welchem erkunden wir Mallorca?'));
   if(mine==='richard')top.forEach(i=>b.append(this.act(groups[i]+' wählen','wählen',{wahl:i})));
   else b.append(node('p','Richard entscheidet sich zwischen '+top.map(i=>groups[i]).join(' und ')+'.'));
   return;
  }
  const g=s.fahrzeug;
  b.append(node('h2','Mit dem '+groups[g]+' über Mallorca!'));
  const picture=vehicleArt(g*3);picture.className='reise-final-art';b.append(picture);
  b.append(node('p',['Wir radeln los. Für den ersten Stopp reicht eine kleine Bucht, an der wir die Räder abstellen können.','Zwei Helme, eine Küstenstraße und wir beide auf dem Roller. Die erste Pause machen wir dort, wo uns das Meer am besten gefällt.','Wir kurbeln die Fenster runter, du suchst die Musik aus und irgendwo zwischen den Bergen und dem Meer halten wir an.'][g]),
   node('p','Unser Fortbewegungsmittel für Mallorca steht fest. Kira & Richard'));
  const archive=node('details');
  archive.append(node('summary','Die drei Memory-Runden'),node('p','Gefundene Paare · Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte),node('h3','Richards gefundene Paare'),tally(scores));
  b.append(archive);
 }
}

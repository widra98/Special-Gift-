import {vehicles,vehicleArt} from './reisemotive.js?v=20261215';
const names={richard:'Richard',kira:'Kira'};
const groups=['Fahrrad','Roller','Auto'];
function node(tag,text,cls){
 const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;
}
function decisionOwner(state){
 if(!state || state.phase!=='reise' || state.behalten)return null;
 if(state.revancheRecht)return state.revancheRecht;
 // Older result formats can omit the owner while still reporting all 27 pairs.
 const {kiraPunkte:k,richardPunkte:r}=state;
 if(!Number.isInteger(k) || !Number.isInteger(r) || k+r!==27 || k===r)return null;
 return k>r?'kira':'richard';
}
const updateHint='Bitte die fünf Abschnitte des Reisepost-Updates in Supabase ausführen und die App erneut öffnen.';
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
  setInterval(()=>{if(document.hidden)return;
   if(this.view==='menu' && this.tile.hidden)this.refresh();
   if(this.view==='reise' && this.data?.phase==='reise' && !this.data.behalten)this.refresh();},20000);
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
   const state=['revanche','behalten'].includes(aktion)
    ?await this.api.rpc('rq_reise15_entscheid',{revision:daten.rev,anfechten:aktion==='revanche'})
    :await this.api.rpc('rq_reise15',{aktion,daten:{rev:this.data?.rev,...daten}});
   if(ticket!==this.ticket)return;
   this.tile.hidden=state.phase==='zu';
   if(this.data?.rev===state.rev && this.data.revancheRecht===state.revancheRecht && this.data.behalten===state.behalten && Boolean(this.data.verlauf)===Boolean(state.verlauf))return;
   this.root.querySelector('[role=alert]')?.remove();
   this.data=state;if(this.view==='reise')this.draw();
  }catch(error){
   if(ticket===this.ticket && this.view==='reise'){
    let msg=this.root.querySelector('[role=alert]');
    if(!msg){msg=node('p');msg.setAttribute('role','alert');this.root.append(msg);}
    const missingDecision=['revanche','behalten'].includes(aktion) && (error.status===404 || /could not find the function|schema cache/i.test(error.message));
    msg.textContent=missingDecision?'Die Revanche-Funktion fehlt noch in der Datenbank. '+updateHint:error.message;
    msg.scrollIntoView({block:'nearest'});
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
  if(s.phase!=='reise' && ((s.revanche && !Array.isArray(s.verlauf)) || (s.phase==='wahl' && !Array.isArray(s.auswahl)))){
   b.append(node('p',updateHint));return;
  }
  if(s.phase==='start'){
   if(s.revanche){
    const letzteFahrt=s.verlauf.at(-1).fahrt;
    b.append(node('h2','Revanche im Reisebüro'),node('p','Drei neue Runden. Alle Paare zählen für den Sieg. Das Reisebüro hat heimlich ausgelost, wessen Paare das neue Gefährt bestimmen. Zur Wahl stehen '+groups.filter((_,i)=>i!==letzteFahrt).join(' und ')+'.'));
    b.append(s.bereit.includes(mine)?node('p','Du hast die Revanche gefordert. Ihr startet, sobald dein Gegenüber bereit ist.'):this.act('Ich bin bereit','bereit'));
    return;
   }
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
   b.append(node('h2',(s.revanche?'Revanche · Runde ':'Runde ')+s.runde+' von 3'),node('p','Paare insgesamt · Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte));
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
  const scores=s.statistik;
  if(s.phase==='auswertung'){
   const winner=s.richardPunkte===s.kiraPunkte?'Gleichstand!':s.richardPunkte>s.kiraPunkte?'Richard gewinnt!':'Kira gewinnt!';
   b.append(node('h2',winner),node('p','Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte+' Paare'));
   if(!s.revanche)b.append(node('h3','Richards gefundene Paare'),tally(scores));
   b.append(mine==='richard'?this.act('Reisepost öffnen','auflösen'):node('p','Richard darf die Reisepost öffnen.'));return;
  }
  if(s.phase==='wahl'){
   const top=s.auswahl;
   b.append(node('h2','Richard hat die Wahl'),node('p','In der Reisewertung liegen mehrere Gefährte gleichauf. Mit welchem erkunden wir Mallorca?'));
   if(mine==='richard')top.forEach(i=>b.append(this.act(groups[i]+' wählen','wählen',{wahl:i})));
   else b.append(node('p','Richard entscheidet sich zwischen '+top.map(i=>groups[i]).join(' und ')+'.'));
   return;
  }
  const g=s.fahrzeug;
  b.append(node('h2','Mit dem '+groups[g]+' über Mallorca!'));
  const owner=decisionOwner(s);
  if(s.behalten)b.append(node('p','Die Reisewahl ist bestätigt.'));
  else if(owner){
   const winner=names[owner];
   b.append(node('h3',winner+' gewinnt · '+s.kiraPunkte+' Paare für Kira, '+s.richardPunkte+' für Richard'));
   if(owner===mine)b.append(this.act('Revanche fordern','revanche'),this.act('Gefährt behalten','behalten'),
    node('p','Eine Revanche startet drei neue Runden. Mit „Gefährt behalten“ bestätigst du eure Reisewahl endgültig.'));
   else b.append(node('p',winner+' entscheidet, ob ihr das Gefährt behaltet oder noch einmal spielt.'));
  }else b.append(node('p','Aus diesem Spielstand lässt sich kein Gewinner ermitteln. '+updateHint));
  const picture=vehicleArt(g*3);picture.className='reise-final-art';b.append(picture);
  b.append(node('p',['Wir radeln los. Für den ersten Stopp reicht eine kleine Bucht, an der wir die Räder abstellen können.','Zwei Helme, eine Küstenstraße und wir beide auf dem Roller. Die erste Pause machen wir dort, wo uns das Meer am besten gefällt.','Wir kurbeln die Fenster runter, du suchst die Musik aus und irgendwo zwischen den Bergen und dem Meer halten wir an.'][g]),
   node('p','Unser Fortbewegungsmittel für Mallorca steht fest. Kira & Richard'));
  const archive=node('details');
  archive.append(node('summary',s.revanche?'Die drei Revanche-Runden':'Die drei Memory-Runden'),node('p','Gefundene Paare · Richard '+s.richardPunkte+' · Kira '+s.kiraPunkte));
  if(!s.revanche)archive.append(node('h3','Richards gefundene Paare'),tally(scores));
  b.append(archive);
  if(s.verlauf?.length){
   const log=node('details');log.append(node('summary','Frühere Partien'));
   s.verlauf.forEach((v,i)=>log.append(node('p','Partie '+(i+1)+' · '+groups[v.fahrt]+' · Richard '+v.richard+' · Kira '+v.kira)));
   b.append(log);
  }
 }
}

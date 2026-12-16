import {compactPhoto} from './fotoduell.js?v=20261213';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
function button(text,run,cls='secondary'){
 const b=el('button',text,cls);b.type='button';b.onclick=run;return b;
}
export class Spaziergang{
 constructor(api,points){
  this.api=api;this.points=points;this.root=document.getElementById('gehPanel');this.tile=document.getElementById('gehTile');this.epoch=0;
  setInterval(()=>{if(!document.hidden && this.view==='spaziergang' && !this.history)this.read();},6000);
  setInterval(()=>{if(!document.hidden && this.view==='menu' && this.tile.hidden)this.read();},20000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.read();});
  window.addEventListener('online',()=>this.read());
 }
 route(view,user){
  if(view===this.view && user?.id===this.user?.id)return;
  this.epoch++;this.view=view;this.user=user;this.history=null;this.state=null;this.busy=false;this.reading=false;
  this.form=null;this.root.replaceChildren();if(!user)this.tile.hidden=true;
  this.read();
 }
 async read(){
  if(!this.user || !['menu','spaziergang'].includes(this.view) || this.reading || this.busy)return;
  this.reading=true;const e=this.epoch;
  try{const state=await this.api.rpc('rq_spaziergang',{aktion:'lesen',daten:{runde:this.history}});
   if(e===this.epoch)this.show(state);
  }catch(err){if(e===this.epoch && this.view==='spaziergang')this.error(err);}
  finally{if(e===this.epoch)this.reading=false;}
 }
 error(err){
  let out=this.root.querySelector('[role=alert]');if(!out){out=el('p');out.setAttribute('role','alert');this.root.append(out);}
  out.textContent=err.message;
 }
 async act(aktion,daten={},prepare){
  if(this.busy)return;
  const e=++this.epoch;this.busy=true;this.reading=false;
  if(this.form)this.form.field.disabled=true;
  try{
   if(prepare)Object.assign(daten,await prepare());
   if(e!==this.epoch)return;
   const state=await this.api.rpc('rq_spaziergang',{aktion,daten});
   if(e!==this.epoch)return;
   if(aktion==='fund')this.form=null;
   this.show(state,true);
  }catch(err){if(e===this.epoch)this.error(err);}
  finally{if(e===this.epoch){this.busy=false;if(this.form)this.form.field.disabled=false;}}
 }
 jump(id){this.epoch++;this.reading=false;this.busy=false;this.history=id;this.state=null;this.form=null;this.read();}
 show(state,force=false){
  this.tile.hidden=!state.frei;
  if(this.view!=='spaziergang')return;
  const previous=this.state;this.state=state;
  if(!force && JSON.stringify(previous)===JSON.stringify(state) && !this.root.querySelector('[role=alert]'))return;
  this.root.replaceChildren();
  if(!state.frei){this.root.append(el('p','Richard öffnet zuerst das Spaziergang-Türchen.'));return;}
  const r=state.runde;
  if(!r){
   const intro=el('article',null,'panel');
   intro.append(el('h2','Eine Runde um den Block'),el('p','Trudchen: „Herr Haschenz, wie weit soll ich Ihren Spaziergang planen?“'),
    el('p','Uwe: „Wenn die beiden bis zur Ecke kommen und unterwegs was entdecken, reicht mir das als Dienstreise.“'),
    el('p','Kira: „Jacke an, Schatz? Wir bekommen ein Motto und schauen unterwegs, was uns dazu auffällt.“'),
    button('Spaziergang starten',()=>this.act('start'), 'primary'));this.root.append(intro);return;
  }
  const done=r.fertig.includes(this.user.id);
  const title=el('article',null,'panel geh-motto');
  title.append(el('small',new Date(r.beginn).toLocaleDateString('de-DE',{timeZone:'Europe/Berlin',day:'numeric',month:'long',year:'numeric'})),el('h2',r.motto));
  const k=r.funde.filter(f=>f.person==='kira').length,rich=r.funde.length-k;
  title.append(el('p','Kira · '+k+'   |   Richard · '+rich));
  this.root.append(title);
  if(r.ende){
   this.form=null;
   title.append(el('strong',r.sieger?(k>rich?'Kira':'Richard')+' gewinnt einen Prämienpunkt.':'Gleichstand! Ihr habt gleich viele Funde gesammelt.'));
   if(!r.nachher)title.append(button('Neuen Spaziergang starten',()=>{this.history=null;this.act('start',{runde:r.id});},'primary'));
   if(!this.history && (!previous || previous.runde?.ende!==r.ende))this.points().catch(()=>{});
  }else if(done){
   this.form=null;title.append(el('p','Deine Sammlung ist fertig. Sobald ihr beide fertig seid, wird abgerechnet.'));
  }else{
   if(!this.form || this.form.runde!==r.id)this.form=this.makeForm(r.id);
   this.root.append(this.form.field);
  }
  if(r.funde.length){
   const list=el('ul',null,'geh-funde');this.root.append(el('h2','Eure Funde'),list);
   for(const f of r.funde){
    const row=el('li');row.append(el('small',f.person==='kira'?'Kira':'Richard'),el('strong',f.titel||'Fotofund'));
    if(f.foto){
     const show=button('Foto ansehen',async()=>{
      show.disabled=true;
      try{const photo=await this.api.rpc('rq_spaziergang',{aktion:'foto',daten:{runde:r.id,fund:f.id}});
       const img=el('img');img.alt=f.titel||'Fotofund';img.src='data:image/jpeg;base64,'+photo;show.replaceWith(img);
      }catch(err){show.disabled=false;if(show.isConnected)this.error(err);}
     },'text-btn');row.append(show);
    }
    list.append(row);
   }
  }
  if(!r.ende && !done)this.root.append(button('Meine Sammlung abschließen',()=>{
   if(this.busy)return;
   if(confirm('Alle deine Funde gespeichert? Danach ist deine Sammlung für diesen Spaziergang abgeschlossen.'))this.act('fertig',{runde:r.id});
  }));
  if(r.vorher && (r.ende || done))this.root.append(button('Vorheriger Spaziergang',()=>this.jump(r.vorher)));
  if(this.history)this.root.append(button('Zum aktuellen Spaziergang',()=>this.jump(null)));
 }
 makeForm(id){
  const field=el('fieldset',null,'panel'),label=el('label','Was hast du entdeckt?'),input=el('input');input.maxLength=120;label.append(input);
  const picture=el('label','Foto aufnehmen oder auswählen'),file=el('input');file.type='file';file.accept='image/*';picture.append(file);
  let fid=crypto.randomUUID();const newId=()=>{fid=crypto.randomUUID();};input.oninput=newId;file.onchange=newId;
  const save=button('Fund eintragen',()=>{
   if(!input.value.trim() && !file.files.length){this.error(Error('Trage einen Fund ein oder wähle ein Foto.'));return;}
   const selected=file.files[0];this.act('fund',{runde:id,fund:fid,titel:input.value.trim()},async()=>({foto:selected?await compactPhoto(selected):null}));
  },'primary');
  field.append(el('legend','Fund sammeln'),label,picture,save);
  return {runde:id,field};
 }
}

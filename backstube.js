import {details,paintHouse} from './lebkuchenkunst.js?v=20261214';
import {compactPhoto} from './fotoduell.js?v=20261213';
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;};
function button(label,fn){const b=node('button',label,'secondary');b.type='button';b.onclick=fn;return b;}
function link(label,route){const a=node('a',label,'btn-back');a.href='#'+route;return a;}
const answers=['Klar, Schatz. Wo fangen wir an?','Bin ich jetzt offiziell Uwes Vertretung in der Weihnachtsbäckerei?'];
function canvas(width,height,label){const e=document.createElement('canvas');e.width=width;e.height=height;e.setAttribute('role','img');e.setAttribute('aria-label',label);return e;}

export class Backstube{
 constructor(api){
  this.api=api;this.epoch=0;this.tile=document.getElementById('backTile');this.thread=document.getElementById('backThread');
  this.chat=document.getElementById('backChat');this.board=document.getElementById('backHaus');
  const wake=()=>{if(!document.hidden && ['lebkuchen','backpost','menu','kundendienst'].includes(this.view))void this.read();};
  document.addEventListener('visibilitychange',wake);
  setInterval(()=>{
   if(this.view==='lebkuchen' && this.data?.auswahl?.length!==20)wake();
   else if(this.view==='backpost' && this.data?.phase<3)wake();
  },5000);
  setInterval(()=>{
   if(this.view==='menu' && this.user?.person==='kira' && this.tile.hidden)wake();
   if(this.view==='kundendienst' && this.thread.hidden)wake();
  },20000);
 }
 route(view,user){
  if(view===this.view && user?.id===this.user?.id)return;
  this.epoch++;this.view=view;this.user=user;this.busy=false;this.loading=false;this.key='';this.picked=null;this.data=null;
  this.board.replaceChildren();this.chat.replaceChildren();
  if(!user){this.tile.hidden=this.thread.hidden=true;return;}
  if(['lebkuchen','backpost','menu','kundendienst'].includes(view))void this.read();
 }
 async read(){
  if(!this.user || this.busy || this.loading)return;
  const token=this.epoch;this.loading=true;
  try{const d=await this.api.rpc('rq_back14');if(token===this.epoch)this.accept(d);}
  catch(e){if(token===this.epoch)this.error(e);}
  finally{if(token===this.epoch)this.loading=false;}
 }
 error(e){
  const root=this.view==='backpost'?this.chat:this.view==='lebkuchen'?this.board:null;if(!root)return;
  let msg=root.querySelector('[role=alert]');if(!msg){msg=node('p');msg.setAttribute('role','alert');root.append(msg);}msg.textContent=e.message;
 }
 accept(d){
  this.tile.hidden=d.phase<3;this.thread.hidden=d.phase<1;
  const key=JSON.stringify(d);if(key===this.key)return;
  this.key=key;this.data=d;this.picked=null;
  if(this.view==='backpost')this.story();
  if(this.view==='lebkuchen')this.build();
 }
 async act(aktion,daten={},go=false){
  if(this.busy)return;const token=++this.epoch;this.busy=true;this.loading=false;
  try{const d=await this.api.rpc('rq_back14',{aktion,daten});if(token!==this.epoch)return;
   this.accept(d);if(go)location.hash='lebkuchen';
  }catch(e){if(token===this.epoch)this.error(e);}
  finally{if(token===this.epoch)this.busy=false;}
 }
 story(){
  const root=this.chat,d=this.data,rich=this.user.person==='richard';root.replaceChildren();
  if(d.phase<1){root.append(node('p','Richard öffnet zuerst das Weihnachtstürchen.'));return;}
  const log=node('div','','elf-log funk-log');log.setAttribute('role','log');root.append(log);
  const say=(name,text)=>{const b=node('div','',name==='Richard'?'elf-bubble elf-own':'elf-bubble');b.append(node('strong',name),node('p',text));log.append(b);};
  say('Trudchen','Uwe, warum zieht sich eine Spur aus Zuckerguss über den ganzen Tisch?');
  say('Uwe','Weil Kira und ich heute das Lebkuchenhaus verzieren sollen. Ich hab den Spritzbeutel auf die Seite gelegt und bin drübergerollt.');
  say('Trudchen','Und der Schlenker am Ende?');say('Uwe','Da bin ich vom Tisch gefallen.');
  say('Kira','Schatz, könntest du Uwes Teil übernehmen und das Haus mit mir gestalten? Die vier Wände stehen schon. Alles, was das Häuschen zu unserem macht, dürfen wir noch aussuchen.');
  if(d.phase===1){
   if(rich)answers.forEach((text,wahl)=>root.append(button(text,()=>this.act('antwort',{wahl}))));
   else root.append(node('p','Richard ist mit seiner Antwort dran.'));
  }else{
   say('Richard',answers[d.antwort]);
   say('Uwe',d.antwort===0?'Ich würde mit dem Dach anfangen, Herr Haschenz. Von hier unten kann ich durch den Schornstein bis in die Küche gucken.':'Ja, Herr Haschenz. Hiermit übergebe ich Ihnen den Spritzbeutel. Sie haben zwei Hände und sind damit für diese Stelle besser qualifiziert als ich.');
   say('Kira','Ich hab eine Idee, Schatz. Wir wechseln uns ab. Du suchst das Dach aus, ich danach die Haustür. Dann bist du wieder dran. Für jedes Detail gibt’s drei Varianten.');
   say('Kira','Zehn Entscheidungen für dich, zehn für mich. Ich bin gespannt, wie unser Häuschen am Ende aussieht. Und nächstes Weihnachten stellen wir das Handy in die Küche und backen es genau so nach. ❤️');
   say('Kira','Du darfst anfangen. Welches Dach bekommt unser Lebkuchenhaus?');
   if(d.phase>=3)root.append(link('Unser Lebkuchenhaus bauen','lebkuchen'));
   else if(rich)root.append(button('Unser Lebkuchenhaus bauen',()=>this.act('bauen',{},true)));
  }
  const reply=log.querySelector('.elf-own');
  if(reply)log.scrollTop=reply.getBoundingClientRect().top-log.getBoundingClientRect().top;
 }
 build(){
  const root=this.board,d=this.data;root.replaceChildren();
  if(d.phase<3){root.append(d.phase?link('Zur Weihnachtsbäckerei','backpost'):node('p','Richard öffnet zuerst das Weihnachtstürchen.'));return;}
  const n=d.auswahl.length,art=canvas(990,696,'Euer gemeinsam gestaltetes Lebkuchenhaus');
  art.className='back-picture';root.append(art);paintHouse(art,d.auswahl);
  if(n===20){this.card(root,d);return;}
  const mine=(n%2===0)===(this.user.person==='richard'),who=n%2?'Kira':'Richard';
  const [part,...row]=details[n],options=row.slice(0,3),crop=row[3];
  const box=node('section','','back-paper');root.append(box);
  box.append(node('small','Bauschritt '+(n+1)+' von 20 · '+who),node('h2',part+' gestalten'));
  if(!mine){box.append(node('p',who+' wählt als Nächstes. Das Haus aktualisiert sich hier automatisch.'));return;}
  const list=node('div','','back-options'),save=button('Übernehmen',()=>{if(this.picked!==null)void this.act('wahl',{schritt:n,wahl:this.picked});});
  save.className='back-save';save.disabled=true;
  options.forEach((text,i)=>{
   const sample=[...d.auswahl,i];
   const pick=button('',()=>{this.picked=i;paintHouse(art,sample);[...list.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));save.disabled=false;});
   pick.setAttribute('aria-pressed','false');
   const thumb=canvas(228,148,'');thumb.removeAttribute('role');thumb.setAttribute('aria-hidden','true');paintHouse(thumb,sample,crop);
   pick.append(thumb,node('span',text));list.append(pick);
  });
  box.append(list,save);
 }
 card(root,d){
  const card=node('section','','back-paper');root.append(card);
  card.append(node('h2','Unser fertiges Lebkuchenhaus'),node('p','20 von 20 Details · Gemeinsam gestaltet'));
  const box=node('details');box.append(node('summary','Backkarte für nächstes Weihnachten'));
  const list=node('ul');d.auswahl.forEach((v,i)=>list.append(node('li',details[i][0]+' · '+details[i][v+1])));box.append(list);card.append(box);
  if(d.foto){
   const img=node('img');img.alt='Euer nachgebackenes Lebkuchenhaus';img.className='back-picture';card.append(img);
   const token=this.epoch;this.api.rpc('rq_back14',{aktion:'foto_lesen'}).then(b=>{if(token===this.epoch)img.src='data:image/jpeg;base64,'+b;}).catch(e=>{if(token===this.epoch)this.error(e);});
  }else{
   const label=node('label','Foto vom nachgebackenen Haus ergänzen');const field=document.createElement('input');field.type='file';field.accept='image/*';
   field.onchange=async()=>{if(!field.files[0])return;const token=this.epoch;field.disabled=true;
    try{const foto=await compactPhoto(field.files[0]);if(token===this.epoch)await this.act('foto',{foto});}
    catch(e){if(token===this.epoch)this.error(e);}finally{field.disabled=false;}
   };label.append(field);box.append(label);
  }
 }
}

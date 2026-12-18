import {compactPhoto} from './fotoduell.js?v=20261213';

const opening = [
  ['Trudchen','Richard, wegen gestern wollte ich noch mal Danke sagen. Ich bin fix und fertig und ihr habt euch auch eine Pause verdient. Auch als Elf in Ausbildung hast du dir eine Pause verdient. Uwe kümmert sich um alles, ich.. werde... we.. inter.. schla...'],
  ['Uwe','Das mach ich mit lin.. äähh unten? Jedenfalls 22:30 in der Stadt sein Richard. Brauchst du noch mehr Infos?']
];
const paths = {
  ort:['Naja wäre schon nett Uwe? Wo in der Stadt soll ich denn sein?', 'Richard du fragst immer Dinge... Da muss ich erstmal schauen. Und das kann ohne Arme echt dauern.'],
  abenteuer:['Nein das passt, auf ins Abenteuer!', "So ist's richtig, auf uns Abenteuer!"]
};
function el(tag,text,cls) {
  const n=document.createElement(tag);
  if(text)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function button(text,run,cls='secondary') {
  const n=el('button',text,cls);n.type='button';n.onclick=run;return n;
}
function field(form,label,tag='input',type='text',limit) {
  const wrap=el('label',label),n=el(tag);
  if(tag==='input')n.type=type;
  if(limit)n.maxLength=limit;
  wrap.append(n);form.append(wrap);return n;
}
function submit(form,text,run) {
  const b=el('button',text,'primary');b.type='submit';form.append(b);
  form.onsubmit=event=>{event.preventDefault();run();};
}
function bubble(who,text) {
  const box=el('article',null,'elf-bubble'+(who==='Richard'?' elf-own':''));
  box.append(el('strong',who),el('p',text));return box;
}

export class Freundeskreis {
  constructor(api) {
    this.api=api;
    this.tile=document.getElementById('freundeTile');
    this.link=document.getElementById('freundeThread');
    this.cards=document.getElementById('freundePanel');
    this.chat=document.getElementById('freundeChat');
    this.generation=0;
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.read();});
  }
  route(name,user) {
    const view=user&&['menu','kundendienst','freundepost','freundeskreis'].includes(name)?name:null;
    if(this.view===view && this.uid===user?.id)return;
    ++this.generation;
    clearTimeout(this.timer);
    this.view=view;this.uid=user?.id;this.person=user?.person;this.busy=false;this.reading=false;
    this.cards.replaceChildren();this.chat.replaceChildren();this.list=null;this.lastChat=null;
    this.tile.hidden=true;this.link.hidden=true;
    if(view)this.read();
  }
  rpc(aktion,daten={}){return this.api.rpc('rq_freunde18',{aktion,daten});}
  schedule(ms=12000) {
    clearTimeout(this.timer);
    if(this.view)this.timer=setTimeout(()=>this.read(),Math.max(100,Math.min(ms,2147483647)));
  }
  error(err) {
    const host=this.view==='freundepost'?this.chat:this.cards;
    let msg=host.querySelector('[role=alert]');
    if(!msg){msg=el('p',null,'status error');msg.setAttribute('role','alert');host.prepend(msg);}
    msg.textContent=err.message;
  }
  async read() {
    if(!this.view || this.busy || this.reading)return;
    if(document.hidden){this.schedule();return;}
    const g=this.generation;this.reading=true;
    let next=12000;
    try {
      const flags=await this.rpc('status');
      if(g!==this.generation)return;
      this.tile.hidden=!flags.kachel;
      const canOpen=this.person==='richard' && flags.warte_ms<=23*60*60*1000;
      this.link.hidden=!flags.chat && !canOpen;
      this.link.textContent=flags.chat?'Türchen 18 · Uwes Einladung':'Türchen 18 öffnen · Uwes Einladung';
      this.link.onclick=flags.chat?null:async event=>{
        event.preventDefault();
        try{
          await this.rpc('öffnen');
          if(g===this.generation)location.hash='freundepost';
        }catch(err){
          if(g===this.generation){this.link.textContent=err.message+' · Erneut öffnen';}
        }
      };
      if(this.view==='menu')next=flags.kachel?null:flags.warte_ms+30;
      else if(this.view==='kundendienst' && flags.chat)next=null;
      else if(flags.warte_ms>0)next=Math.min(next,flags.warte_ms+30);
      if(this.view==='freundepost' && flags.chat){
        const s=await this.rpc('chat');if(g===this.generation)this.drawChat(s);
      }else if(this.view==='freundeskreis' && flags.kachel){
        const s=await this.rpc('karten');if(g===this.generation)this.drawCards(s.karten);
      }else if(this.view==='freundeskreis' || this.view==='freundepost'){
        const host=this.view==='freundepost'?this.chat:this.cards;
        host.textContent=this.view==='freundepost'?'Richard öffnet zuerst die 18.':'Der Freundeskreis öffnet am 18. Dezember um 23 Uhr.';
      }
    }catch(err){if(g===this.generation)this.error(err);}
    finally{if(g===this.generation){this.reading=false;if(next!==null)this.schedule(next);}}
  }
  async save(action,data,prepare) {
    if(this.busy)return false;
    const g=++this.generation;this.busy=true;this.reading=false;clearTimeout(this.timer);
    const host=this.view==='freundepost'?this.chat:this.cards;
    host.inert=true;
    try {
      if(prepare)data.foto=await prepare();
      if(g!==this.generation)return false;
      const s=await this.rpc(action,data);
      if(g!==this.generation)return false;
      host.querySelector('[role=alert]')?.remove();
      if(this.view==='freundepost')this.drawChat(s);else this.drawCards(s.karten,true);
      return true;
    }catch(err){if(g===this.generation)this.error(err);return false;}
    finally{host.inert=false;if(g===this.generation){this.busy=false;this.schedule();}}
  }
  drawChat(s) {
    const key=JSON.stringify([s.auswahl,s.richard]);
    if(this.lastChat===key)return;
    this.lastChat=key;
    const log=el('div',null,'elf-log');
    for(const [who,text] of opening)log.append(bubble(who,text));
    if(s.auswahl){
      const [reply,uwe]=paths[s.auswahl];log.append(bubble('Richard',reply),bubble('Uwe',uwe));
    }else if(s.richard){
      const choices=el('div',null,'elf-choices');
      for(const [wahl,[label]] of Object.entries(paths))choices.append(button(label,()=>this.save('wahl',{wahl})));
      log.append(choices);
    }
    this.chat.replaceChildren(log);
  }
  newCard() {
    const details=el('details',null,'panel'),form=el('form');
    details.append(el('summary','Idee für ein Treffen eintragen'),form);
    const mit=field(form,'Mit wem?','input','text',120),idee=field(form,'Was wollen wir machen?','input','text',240);
    const fragt=field(form,'Wer fragt nach?','select');
    for(const name of ['Kira','Richard','Beide'])fragt.add(new Option(name,name));
    const termin=field(form,'Termin (optional)','input','date');
    mit.required=true;idee.required=true;
    let id=crypto.randomUUID();
    submit(form,'Idee speichern',async()=>{
      if(await this.save('neu',{id,mit:mit.value,idee:idee.value,fragt:fragt.value,termin:termin.value})){
        form.reset();details.open=false;id=crypto.randomUUID();
      }
    });
    return details;
  }
  drawCards(cards,force=false) {
    if(!this.list){
      this.list=el('div');this.cards.replaceChildren(this.newCard(),this.list);
    }
    let previous=null;
    for(const c of cards){
      let card=this.list.querySelector('[data-id="'+c.id+'"]');
      const key=JSON.stringify(c);
      if(!card||card.dataset.state!==key){
        if(!force && card && (card.contains(document.activeElement)||card.querySelector('input[type=file]')?.files.length)){
          previous=card;continue;
        }
        const updated=this.card(c);updated.dataset.id=c.id;updated.dataset.state=key;
        if(card)card.replaceWith(updated);
        else this.list.insertBefore(updated,previous?previous.nextSibling:this.list.firstChild);
        card=updated;
      }
      previous=card;
    }
  }
  card(c) {
    const box=el('article',null,'panel');
    box.append(el('h2',c.idee),el('p',c.mit+' · '+(c.termin?c.termin.split('-').reverse().join('.'):'Termin offen')));
    if(!c.getroffen){
      box.append(el('p','Wer fragt nach? '+c.fragt));
      const form=el('form'),date=field(form,'Termin festlegen','input','date');
      date.value=c.termin||'';date.required=true;
      submit(form,'Termin speichern',()=>this.save('termin',{id:c.id,termin:date.value}));
      box.append(form,button('Wir haben uns getroffen',()=>this.save('erlebt',{id:c.id})));
      return box;
    }
    box.append(el('h3','Satz des Abends'));
    if(c.saetze){
      for(const [person,satz] of Object.entries(c.saetze))box.append(bubble(person,satz));
    }else if(c.mein){
      box.append(el('p','Dein Satz: „'+c.mein+'“'),el('p','Sobald ihr beide eingetragen habt, seht ihr beide Sätze.'));
    }else{
      const form=el('form'),input=field(form,'Welcher Satz bleibt dir von diesem Abend?','textarea','text',300);input.required=true;
      submit(form,'Satz verdeckt speichern',()=>this.save('satz',{id:c.id,satz:input.value}));box.append(form);
    }
    if(c.foto){
      const show=button('Erinnerungsfoto ansehen',async()=>{
        show.disabled=true;
        try{
          const data=await this.rpc('foto',{id:c.id});
          const img=el('img');img.src='data:image/jpeg;base64,'+data;img.alt='Erinnerungsfoto zu '+c.idee;img.style.maxWidth='100%';
          show.replaceWith(img);
        }catch(err){if(show.isConnected)this.error(err);show.disabled=false;}
      });box.append(show);
    }
    const form=el('form'),file=field(form,c.foto?'Anderes Foto auswählen':'Erinnerungsfoto auswählen','input','file');
    file.accept='image/*';file.required=true;
    submit(form,'Foto speichern',async()=>{
      const photo=file.files[0];if(photo&&await this.save('bild',{id:c.id},()=>compactPhoto(photo))) {
        form.reset();
        if(c.foto && box.isConnected){ box.dataset.state=''; await this.read(); }
      }
    });
    box.append(form);return box;
  }
}

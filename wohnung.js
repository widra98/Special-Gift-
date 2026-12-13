import { compactPhoto } from './fotoduell.js?v=20261213';

const rooms=['Büro','Großes Bad','Kleines Bad','Flur','Wohnzimmer','Küche','Schlafzimmer','Balkon'];
const names=['Klar, Richard passt.','Nein, Frau Trudchen, wir wollen es mal förmlich halten.'];
const stays=['Eine Gurke auf meinem Sofa? Na gut, für eine Zeit wird es schon gehen.','Ja, na klar kann Uwe hier bleiben. Ich habe immer gerne Gesellschaft da.'];
const el=(tag,text='',cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
};
function btn(text,fn){
  const n=el('button',text,'secondary');n.type='button';n.onclick=fn;return n;
}
function link(text,hash){
  const n=el('a',text,'btn-back');n.href='#'+hash;return n;
}

export class Wohnung {
  constructor(api){
    this.api=api;this.epoch=0;
    this.tile=document.getElementById('wohnTile');this.thread=document.getElementById('wohnThread');
    this.chat=document.getElementById('wohnChat');this.board=document.getElementById('wohnInhalt');
    this.room='';this.project=null;
  }
  async route(view,user){
    if(view===this.view && user?.id===this.user?.id)return;
    const token=++this.epoch;
    this.user=user;this.view=view;this.busy=false;
    this.images?.disconnect();this.chat.replaceChildren();this.board.replaceChildren();
    if(!user){this.tile.hidden=this.thread.hidden=true;this.room='';this.project=null;return;}
    if(!['menu','kundendienst','wohnpost','wohnprojekte'].includes(view))return;
    const full=['wohnpost','wohnprojekte'].includes(view);
    try{
      const data=await this.api.rpc('rq_wohn13',{aktion:full?'lesen':'status'});
      if(token!==this.epoch)return;
      this.accept(data);
    }catch(e){if(token===this.epoch && full)this.error(e);}
  }
  accept(data){
    this.d=data;
    this.tile.hidden=data.phase<3;this.thread.hidden=data.phase<1;
    const title=data.phase>=4?'Wohnungsprojekte':'Wohnungsexposé';
    this.tile.querySelector('strong').textContent=title;document.getElementById('wohnTitel').textContent=title;
    if(this.view==='wohnpost')this.story();
    if(this.view==='wohnprojekte')this.workspace();
  }
  get richard(){return this.user?.person==='richard';}
  error(e){
    const root=this.view==='wohnpost'?this.chat:this.board;
    let n=root.querySelector('[role=alert]');
    if(!n){n=el('p');n.setAttribute('role','alert');root.append(n);}
    n.textContent=e.message;n.scrollIntoView({block:'nearest'});
  }
  async act(action,data={},control,prepare){
    if(this.busy)return;
    this.busy=true;const token=this.epoch,old=this.d.phase;
    if(control)control.disabled=true;
    try{
      if(prepare)data=await prepare();
      if(token!==this.epoch)return;
      const next=await this.api.rpc('rq_wohn13',{aktion:action,daten:data});
      if(token!==this.epoch)return;
      this.accept(next);
      if(action==='speichern' && ((old===3 && next.phase>=4)||(old===5 && next.phase>=6))){
        this.room='';this.project=null;location.hash='wohnpost';
      }
    }catch(e){if(token===this.epoch)this.error(e);}
    finally{if(token===this.epoch){this.busy=false;if(control)control.disabled=false;}}
  }
  story(){
    const root=this.chat,d=this.d,p=d.phase;root.replaceChildren();
    if(!p){root.append(el('p','Richard öffnet zuerst das Immobilien-Türchen.'));return;}
    const log=el('div','','elf-log funk-log');log.setAttribute('role','log');root.append(log);
    const say=(name,text)=>{
      const bubble=el('div','',name==='Richard'?'elf-bubble elf-own':'elf-bubble');
      bubble.append(el('strong',name),el('p',text));log.append(bubble);
    };
    const option=(text,action,wahl)=>{
      if(this.richard)root.append(btn(text,e=>this.act(action,{wahl},e.currentTarget)));
    };
    say('Uwe','Na toll. Gestern hatte ich eine Wohnung und zwei Beine. Heute bin ich eine Gurke in Leipzig, und jetzt wollen die mir auch noch die Wohnung wegnehmen. Bleib ich jetzt eigentlich eine Gurke? Und warum erfahre ich von meinem Umzug aus einem Brief an Herrn Haschenz?');
    say('Trudchen','Uwe, eins nach dem anderen. Deine Wohnung ist noch da. Für das mit der Gurke suchen wir eine Lösung. Bis dahin wär’s gut, wenn du erst mal bei Herrn Haschenz bleiben könntest.');
    say('Trudchen','Apropos, Herr Haschenz … jetzt schreiben wir uns fast jeden Tag, und einer unserer Mitarbeiter wohnt auf Ihrem Sofa. Dürfen wir Sie eigentlich mal Richard nennen?');
    if(p===1){option(names[0],'anrede',true);option(names[1],'anrede',false);}
    if(p>=2){
      say('Richard',names[d.du?0:1]);
      say('Trudchen',d.du?'Also gut, dann haben wir das geklärt. Wie machen wir das jetzt mit Uwe, Richard? Kann er erst mal bei dir bleiben?':'Also gut, dann haben wir das geklärt. Wie machen wir das jetzt mit Uwe, Herr Haschenz? Kann er erst mal bei Ihnen bleiben?');
    }
    if(p===2)stays.forEach((s,i)=>option(s,'bleiben',i===1));
    if(p>=3){
      say('Richard',stays[Number(d.gesellschaft)]);
      say('Uwe','Ja, toll. Gesellschaft. Diese Couch ist nun wirklich nicht das Wahre. Vielleicht will ich ganz woanders wohnen. Als Gurke. Alleine. Auch mal ohne Trudchen. Ihr nervt mich alle so sehr! Ich dachte, wenigstens als Gurke hätte ich endlich meine Ruhe.');
      say('Trudchen',(d.du?'Oje, oje, mein Uwe. Richard, vielleicht kannst du ihm zeigen, wo er bei dir zur Ruhe kommen kann?':'Oje, oje, mein Uwe. Herr Haschenz, könnten Sie ihm zeigen, wo er bei Ihnen zur Ruhe kommen kann?')+' Fünf Fotos mit je einem Satz wären schön. Wir machen ihm ein richtiges Exposé.');
    }
    if(p===3)root.append(link('Wohnungsexposé öffnen','wohnprojekte'));
    if(p>=4)say('Uwe','Also, Herr Haschenz. Ich hab mir alle fünf Plätze angesehen. Schön ist es bei Ihnen schon. Vielleicht lasse ich mich drauf ein. Aber ein paar Dinge würde ich gern ändern. Ich sammle da die nächsten Tage und Wochen mal was. Wenn Sie einverstanden sind, könnten wir es eine Weile miteinander versuchen.');
    if(p===4)option('Einverstanden. Wir sammeln die Projekte gemeinsam.','einwilligen',true);
    if(p>=5){
      say('Richard','Einverstanden. Wir sammeln die Projekte gemeinsam.');
      say('Uwe','Gut. Dann fangen Sie an, Herr Haschenz. Zwei Dinge, die Sie ändern oder endlich fertigstellen möchten. Ich hätte gern gewusst, worauf ich mich hier einlasse.');
    }
    if(p>=5)root.append(link('Wohnungsprojekte öffnen','wohnprojekte'));
    if(p>=6){
      say('Uwe','Gut, Herr Haschenz, dann wissen wir, wie wir mit der Wohnung verfahren. Jetzt fehlt nur noch der Untermietvertrag. Ich würde das mit dem Sofa gern schriftlich machen. Heute Nacht stand jemand auf mir. Vier Pfoten. Kein Wort der Entschuldigung.');
      say('Trudchen','Dann haben Sie Nala und Mausi ja schon kennengelernt. Haben denn beide dem Einzug zugestimmt?');
      say('Uwe','Eine hat an mir gerochen. Die andere hat sich mit dem Rücken zu mir hingesetzt.');
      say('Trudchen','Gut, dann fehlt uns von beiden noch die Unterschrift.');
      this.lease(root,p);
    }
    log.scrollTop=log.scrollHeight;
  }
  lease(root,p){
    const card=el('article','','ad-box');root.append(card);
    if(p===6){
      card.append(el('h2','Ein Mietplatz für Uwe'),el('p','Besichtige die drei Angebote. Reiche den Mietplatz ein, den Nala und Mausi freigeben würden.'));
      for(const [id,title,detail] of [
        ['baum','Helle Dachwohnung mit Aussicht','Die obere Etage des Kratzbaums. Nala hat auf dem Kissen eine tiefe Kuhle hinterlassen.'],
        ['karton','Bezugsfertiger Altbau','Ein geräumiger Versandkarton. Hinter der Lasche spitzen zwei graue Ohren hervor.'],
        ['regal','Einzimmerwohnung mit eigenem Eingang','Ein freies Regalfach auf Sofahöhe. Ein Kissen passt hinein, der Blick zum Fernseher ist frei.']
      ]){
        const details=el('details');details.append(el('summary',title),el('p',detail));
        if(this.richard)details.append(btn('Mietplatz einreichen',e=>this.act('mietplatz',{wahl:id},e.currentTarget)));
        card.append(details);
      }
    }else{
      card.append(el('h2','Untermietvertrag'),el('p','Herr Haschenz überlässt Uwe vorübergehend das freie Regalfach in Leipzig. Die obere Etage des Kratzbaums und sämtliche angeblich leeren Kartons bleiben in Katzenbesitz.'),
        el('p','🐾 Nala　　 🐾 Mausi'),el('p','Uwes Anmerkung: „Ich möchte nur festhalten, dass gestern noch von einem Sofa die Rede war.“'));
      if(p===7 && this.richard)card.append(btn('Als Herr Haschenz unterschreiben',e=>this.act('zeichnen',{},e.currentTarget)));
      if(p===8)card.append(el('strong','Unterzeichnet · Herr Haschenz und Uwe'));
    }
  }
  workspace(){
    const root=this.board,p=this.d.phase,entries=this.d.eintraege;
    root.replaceChildren();this.images?.disconnect();
    this.images=new IntersectionObserver(items=>{
      for(const item of items)if(item.isIntersecting){
        this.images.unobserve(item.target);void this.photo(item.target);
      }
    });
    if(p<3){root.append(el('p','Die Kachel öffnet sich nach Richards Gespräch mit Trudchen.'));return;}
    root.append(link(p>=6?'Uwes Nachrichten und Untermietvertrag':'Zum Kundenservice · Uwes Umzug','wohnpost'));
    const places=entries.filter(e=>e.art==='platz'),ideas=entries.filter(e=>e.art==='idee');
    if(p===3){
      root.append(el('h2','Fünf gute Gründe für Leipzig'),el('p',places.length+' von 5 Lieblingsplätzen'));
      if(this.richard)this.form(root,'platz');
      places.forEach(e=>this.entry(root,e));
      return;
    }
    const archive=el('details');archive.append(el('summary','Richards fünf Lieblingsplätze · Wohnungsexposé'));
    root.append(archive);places.forEach(e=>this.entry(archive,e));
    if(p===4){root.append(link('Uwes Nachricht zum Exposé lesen','wohnpost'));return;}
    if(p===5){
      const count=ideas.filter(e=>e.person==='richard').length;
      root.append(el('p','Uwe wartet auf zwei Projekte von Richard · '+count+' von 2'));
    }
    if(this.room){
      root.append(btn('‹ Alle Zimmer',()=>{this.room='';this.project=null;this.workspace();}));
      root.append(el('h2',this.room));
      if(this.project){
        const idea=ideas.find(e=>e.id===this.project);
        if(idea){
          root.append(btn('‹ Zur Zimmerübersicht',()=>{this.project=null;this.workspace();}));
          this.entry(root,idea);
          root.append(el('p',this.stage(idea)));
          if(!idea.ja.includes(this.user.id))root.append(btn('Wollen wir machen',e=>this.act('planen',{id:idea.id},e.currentTarget)));
          if(idea.ja.length===2 && !idea.fertig)root.append(btn('Als fertig markieren',e=>this.act('fertig',{id:idea.id},e.currentTarget)));
          entries.filter(e=>e.projekt===idea.id).forEach(e=>this.entry(root,e));
          this.form(root,'beitrag',idea.id);return;
        }
      }
      this.form(root,'idee');
      for(const idea of ideas.filter(e=>e.raum===this.room)){
        const open=btn(idea.text,()=>{this.project=idea.id;this.workspace();});
        root.append(open,el('p',this.stage(idea)));
      }
    }else{
      const grid=el('div','','menu-grid');root.append(grid);
      rooms.forEach(room=>{
        const count=ideas.filter(e=>e.raum===room).length;
        const b=btn(room,()=>{this.room=room;this.project=null;this.workspace();});
        b.className='menu-card';b.append(el('small',count===1?'1 Idee':count+' Ideen'));grid.append(b);
      });
    }
  }
  stage(e){
    if(e.fertig)return 'Fertig';
    if(e.ja.length===2)return 'Gemeinsam geplant';
    return e.ja.length?'Eine Zusage · zweite Entscheidung offen':'Zur Diskussion';
  }
  entry(root,e){
    const card=el('article','','ad-box');
    card.append(el('strong',e.art==='platz'?e.raum:e.name),el('p',e.text));root.append(card);
    if(e.bild){
      const holder=el('div');holder.dataset.id=e.id;holder.dataset.caption=e.text;
      holder.textContent='Foto laden …';card.append(holder);this.images.observe(holder);
    }
  }
  async photo(holder){
    try{
      const b=await this.api.rpc('rq_wohn13',{aktion:'bild',daten:{id:holder.dataset.id}});
      if(!holder.isConnected)return;
      if(!b)throw Error();
      const img=el('img');img.alt=holder.dataset.caption||'Projektfoto';img.loading='lazy';img.style.maxWidth='100%';
      img.src='data:image/jpeg;base64,'+b;holder.replaceChildren(img);
    }catch{holder.replaceChildren(btn('Foto erneut laden',()=>this.photo(holder)));}
  }
  form(root,art,projekt=null){
    const form=el('form','','ad-box');
    const title={platz:'Was würde Uwe hier gefallen?',idee:'Was möchtet ihr ändern oder fertigstellen?',beitrag:'Projekt besprechen'};
    form.append(el('h3',title[art]));
    const select=el('select');
    if(art==='platz'){
      const label=el('label','Zimmer');rooms.forEach(r=>select.add(new Option(r,r)));label.append(select);form.append(label);
    }
    const field=el('label',art==='platz'?'Dein Satz an Uwe':art==='idee'?'Projektidee':'Nachricht');
    const text=el('textarea');text.required=art!=='beitrag';text.maxLength=2000;field.append(text);form.append(field);
    const photo=el('label',art==='platz'?'Foto des Lieblingsplatzes':'Foto hinzufügen (optional)');
    const file=el('input');file.type='file';file.accept='image/*';file.required=art==='platz';photo.append(file);form.append(photo);
    const save=el('button',art==='platz'?'Lieblingsplatz speichern':art==='idee'?'Idee speichern':'Beitrag senden','primary');
    save.type='submit';form.append(save);root.append(form);
    const id=crypto.randomUUID();
    form.onsubmit=event=>{
      event.preventDefault();
      const raw=text.value.trim(),raum=art==='platz'?select.value:this.room,selected=file.files[0];
      if(!raw && !(art==='beitrag' && selected)){this.error(Error('Bitte einen Text eingeben oder ein Projektfoto wählen.'));return;}
      this.act('speichern',{},save,async()=>({id,art,raum,projekt,text:raw,bild:selected?await compactPhoto(selected):null}));
    };
  }
}

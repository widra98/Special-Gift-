const make=(tag,text,cls)=>{
  const e=document.createElement(tag);
  if(text)e.textContent=text;
  if(cls)e.className=cls;
  return e;
};
function button(label,act) {
  const e=make('button',label,'secondary');
  e.type='button'; e.onclick=act; return e;
}
const stations=[
  {freq:84, uwe:'Uwe hier. Wer ist denn die reizende Stimme am anderen Ende?', flowers:'Ja. Vierzehn rote Rosen. Für jede Woche, die ich an ihn gedacht habe, eine.', ending:'… porentief reine Fliesen.', call:'Trudchen hier. Ja, Sie sind richtig. Also, falls Sie mich anrufen wollten.'},
  {freq:94, uwe:'Uwe. Wenn das wieder wegen gestern ist, möchte ich vorab wissen, wer mithört.', flowers:'Bedanken? Hat er das so gesagt? Trudchen, schreib das bitte auf. Mit Datum. Bevor die Rechtsabteilung wieder was anderes behauptet.', ending:'… das alleinige Sorgerecht für beide Hamster.', call:'Hier Uwe. Das Gerät hat genau einen Knopf. Wenn ich den loslasse, hören Sie mich dann noch?'},
  {freq:103, uwe:'Uwe am Apparat. Mit welchem Uwe darf ich Sie verbinden?', flowers:'Einen Moment, ich verbinde Sie mit Uwe. *Knacks.* Uwe hier, worum geht’s?', ending:'… dass ich mich bei Trudchen entschuldige.', call:'Rechtsabteilung. Unsere Wartemusik hat heute Urlaub. Summen Sie bitte selbst.'}
];
const games={
  sender:{title:'Drei Uwes, eine Blumenkarte', hint:'Stell einen Sender ein und frag nach der Blumenkarte. Welchen Uwe kennst du wieder?', send:'Den hol ich zurück'},
  echo:{title:'Was verspricht Uwe?', hint:'Der Anfang ist auf Band. Dreh am Rad, probier die drei Satzenden aus und funk den passenden Satz an Trudchen.', send:'Satz an Trudchen funken'},
  portal:{title:'Richard übernimmt den Funk', hint:'Trudchens Nachricht soll unseren Uwe erreichen. Dreh zum passenden Empfänger und drück auf Senden.', message:'Bleiben Sie, wo Sie sind. Wir holen Sie da raus.', send:'Nachricht senden'},
  knopf:{title:'Noch ein Funkspruch von Rick', hint:'Funk selbst an Uwe oder lass Trudchen oder die Rechtsabteilung Ricks Warnung übermitteln. Du entscheidest.', message:'Finger weg vom grünen Knopf!', send:'Warnung senden'}
};
const tapedStart='Herr Haschenz, wenn Sie mich hier rausholen, verspreche ich Ihnen';
const flowerQuestion='Herr Haschenz möchte sich bei dem Mann bedanken, der ihm die Blumen geschickt hat. Sind Sie das?';
const berlinTime=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});

function listenButton(text) {
  const synth=window.speechSynthesis;
  if(!synth || !window.SpeechSynthesisUtterance)return null;
  return button('Vorlesen',()=>{
    synth.cancel();
    const line=new SpeechSynthesisUtterance(text);
    line.lang='de-DE';synth.speak(line);
  });
}

export class Dimensionsfunk {
  constructor(api) {
    this.api=api;
    this.serial=0;this.queue=Promise.resolve();
    this.thread=document.getElementById('funkThread');
    setInterval(()=>{if(!document.hidden)void this.read();},3500);
    document.addEventListener('visibilitychange',()=>{
      clearTimeout(this.timer);this.timer=null;
      if(!document.hidden)void this.read();
    });
  }
  route(name,user) {
    const view=['dimensionsfunk','funkprobe','kundendienst'].includes(name)&&user ? name : null;
    if(this.view===view && this.user?.id===user?.id)return;
    this.serial++;this.revision=0;this.pending=0;this.loading=false;
    clearTimeout(this.timer);this.timer=null;this.thread.hidden=true;
    this.deviceDialog?.remove();this.deviceDialog=null;
    this.root?.replaceChildren();this.root=null;this.data=null;this.key='';this.errorText='';
    this.view=view;this.user=user;this.preview=view==='funkprobe';this.owner=user?.person==='kira';
    this.actor=this.owner ? this.preview : view==='dimensionsfunk';
    if(!view)return;
    if(view!=='kundendienst')this.root=document.getElementById(this.preview?'funkProbe':'funkLive');
    if(this.preview&&!this.owner){this.root.textContent='Privater Probelauf.';return;}
    void this.read();
  }
  async read() {
    if(!this.view || this.loading || this.pending || (this.preview&&!this.owner))return;
    const serial=this.serial,rev=this.revision;
    this.loading=true;
    try{
      const data=await this.api.rpc('rq_dimensionsfunk',{daten:{probe:this.preview}});
      if(serial!==this.serial||rev!==this.revision)return;
      if(this.view==='kundendienst'){
        this.thread.hidden=!this.owner && data.stand===0;
        this.thread.textContent=data.stand===28 && data.aktion==='weiter' ? 'Neue Funkpost lesen' : 'Zum Dimensionsfunk';
      }
      else this.draw(data);
    }catch(e){if(serial===this.serial)this.message(e.message);}
    finally{if(serial===this.serial)this.loading=false;}
  }
  message(text) {
    this.errorText=text;
    if(!this.root)return;
    const target=this.deviceDialog?.open ? this.deviceDialog : this.root;
    let item=target.querySelector(':scope > [role=alert]');
    if(!item){item=make('p');item.setAttribute('role','alert');target.append(item);}
    item.textContent=text;
  }
  send(action,extra={}) {
    if(!this.data)return;
    const serial=this.serial, payload={probe:this.preview,lauf:this.data.lauf,stand:this.data.stand,...extra};
    this.pending++;this.revision++;
    this.queue=this.queue.then(async()=>{
      if(serial!==this.serial)return;
      try{
        const data=await this.api.rpc('rq_dimensionsfunk',{aktion:action,daten:payload});
        if(serial!==this.serial)return;
        this.message('');
        if(action==='verwerfen'){location.hash='dimensionsfunk';return;}
        this.draw(data);
      }catch(e){if(serial===this.serial)this.message(e.message);}
      finally{if(serial===this.serial)this.pending--;}
    });
    return this.queue;
  }
  schedule() {
    if(!this.actor || document.hidden || !this.data?.tippt || this.timer)return;
    this.timer=setTimeout(()=>{
      this.timer=null;
      if(!document.hidden)void this.send('weiter');
    },2000);
  }
  draw(d) {
    const key=JSON.stringify(d);
    if(key===this.key){this.schedule();return;}
    const sameStep=this.data?.stand===d.stand && this.data?.lauf===d.lauf && this.data?.aktion===d.aktion;
    const onlyDial=sameStep && this.data.frequenz!==d.frequenz && this.data.aktion===d.aktion;
    this.data=d;this.key=key;
    if(onlyDial && this.dial && this.root.contains(this.dial)) {
      if(!this.actor){this.dial.value=d.frequenz;this.dial.oninput();}
      return;
    }
    clearTimeout(this.timer);this.timer=null;
    const prev=this.root.querySelector('.funk-log');
    const follow=!prev||prev.scrollHeight-prev.scrollTop-prev.clientHeight<45;
    const pos=prev?.scrollTop||0;
    const reopenDevice=!sameStep || Boolean(this.deviceDialog?.open);
    this.deviceDialog?.remove();this.deviceDialog=null;
    this.root.replaceChildren();this.dial=null;
    if(this.owner) this.ownerPanel(d);
    if(d.stand===0){
      this.root.append(make('p',this.preview?'Dein Probelauf ist bereit.':this.owner?'Richard hat das Portalfeld noch nicht geöffnet.':'Öffne zuerst das Portalfeld im Adventskalender.'));
      if(this.preview)this.root.append(button('Probelauf starten',()=>this.send('oeffnen')));
      return;
    }
    const log=make('div',null,'elf-log funk-log');
    log.setAttribute('role','log');log.setAttribute('aria-label','Funkprotokoll');
    for(const m of d.chat){
      const bubble=make('div',null,m.figur==='Richard'?'elf-bubble elf-own':'elf-bubble');
      bubble.append(make('strong',m.figur),make('p',m.text));log.append(bubble);
    }
    this.root.append(log);log.scrollTop=follow?log.scrollHeight:pos;
    if(d.tippt)this.root.append(make('p',d.tippt+' tippt …','rose-typing'));
    if(d.warte && Number.isFinite(Date.parse(d.warte))){
      const time=berlinTime.format(new Date(Math.ceil(Date.parse(d.warte)/60000)*60000));
      const task={10:'Die drei Uwes',11:'Uwes unterbrochener Funkspruch',22:'Richards Sendestation'}[d.stand];
      this.root.append(make('p',task+' · Empfang ab '+time+' Uhr (Berliner Zeit).','funk-wait'));
    }
    if(d.warte==='still')this.root.append(make('p','Funkstille.','rose-typing'));
    const controls=make('div',null,'funk-controls');this.root.append(controls);
    if(games[d.aktion]){
      if(this.actor)this.device(d,reopenDevice);
      else this.radio(controls,d);
    }
    else if(['anrufen','sofa'].includes(d.aktion)) {
      const b=button(d.aktion==='anrufen'?'Zurückrufen':'Uwe aufs Sofa setzen',()=>this.send(d.aktion));
      b.disabled=!this.actor;controls.append(b);
    }
    if(this.errorText)this.message(this.errorText);
    this.schedule();
  }
  device(d,autoOpen) {
    const dialog=make('dialog',null,'funk-device');
    this.deviceDialog=dialog;
    dialog.setAttribute('aria-label','Funkgerät');
    const open=()=>{
      if(dialog.open)return;
      if(typeof dialog.showModal==='function')dialog.showModal();
      else dialog.setAttribute('open','');
      dialog.scrollTop=0;
    };
    const close=button('Zurück zum Funkprotokoll',()=>{
      if(typeof dialog.close==='function')dialog.close();
      else dialog.removeAttribute('open');
    });
    const launcher=button('Funkgerät öffnen',open);
    launcher.className='primary funk-launcher';
    this.root.prepend(launcher);
    dialog.append(close);
    this.radio(dialog,d);
    this.root.append(dialog);
    if(autoOpen)open();
  }
  ownerPanel(d) {
    const box=make('section',null,'funk-owner');
    box.append(make('strong',this.preview?'Privater Probelauf':'Richards Live-Ansicht'));
    if(this.preview) {
      box.append(make('p','Zeitfenster sind im Probelauf offen. Nur du siehst diesen Verlauf.'),
        button('Probelauf löschen und zu Richard wechseln',()=>this.send('verwerfen')));
    }else{
      const link=make('a','Zum privaten Probelauf','btn-back');link.href='#funkprobe';
      box.append(link);
    }
    if(!this.preview || d.stand>=28) {
      if(d.freigabe)box.append(make('p',this.preview?'Probefinale freigegeben.':'Finale für Richard freigegeben.'));
      else{
        const start=button(this.preview?'Probefinale freigeben':'Uwe ist angekommen',()=>{
          if(this.preview || window.confirm('Hat Richard das Geschenk ausgepackt? Damit gibst du sein echtes Finale frei.'))void this.send('freigeben');
        });
        box.append(start);
      }
    }
    this.root.append(box);
  }
  radio(box,d) {
    const game=games[d.aktion];
    const panel=make('section',null,'funk-radio');box.append(panel);
    panel.append(make('h2',game.title),make('p',game.hint));
    if(game.message)panel.append(make('blockquote',game.message));
    if(d.aktion==='echo')panel.append(make('blockquote',tapedStart+' …'));
    const label=make('label','Frequenz'),out=make('output'), dial=document.createElement('input');
    this.dial=dial;dial.type='range';dial.min=80;dial.max=110;dial.step=1;dial.value=d.frequenz;dial.disabled=!this.actor;
    const knob=make('div',null,'funk-knob');
    knob.setAttribute('aria-hidden','true');
    const turn=event=>{
      const rect=knob.getBoundingClientRect();
      const x=event.clientX-(rect.left+rect.width/2),y=event.clientY-(rect.top+rect.height/2);
      if(Math.hypot(x,y)<8)return;
      const angle=Math.max(-135,Math.min(135,Math.atan2(x,-y)*180/Math.PI));
      dial.value=Math.round(80+(angle+135)/9);dial.oninput();
    };
    if(this.actor){
      knob.onpointerdown=event=>{knob.setPointerCapture(event.pointerId);turn(event);};
      knob.onpointermove=event=>{if(knob.hasPointerCapture(event.pointerId))turn(event);};
      knob.onpointerup=event=>{if(knob.hasPointerCapture(event.pointerId)){turn(event);knob.releasePointerCapture(event.pointerId);dial.onchange();}};
    }
    label.append(out,dial);panel.append(knob,label);
    const signal=make('div',null,'funk-signal');panel.append(signal);
    const presets=make('div',null,'funk-presets');
    for(const station of stations){
      const tune=button(station.freq+' MHz',()=>{
        dial.value=station.freq;dial.oninput();dial.onchange();
      });
      tune.disabled=!this.actor;presets.append(tune);
    }
    panel.insertBefore(presets,signal);
    signal.setAttribute('aria-live','polite');
    const save=button(game.send,()=>this.send(d.aktion,{frequenz:Number(dial.value)}));
    panel.append(save);
    dial.oninput=()=>{
      const f=Number(dial.value);
      out.textContent=f+' MHz';knob.style.setProperty('--winkel',((f-80)*9-135)+'deg');
      signal.replaceChildren();
      if(this.errorText)this.message('');
      const station=stations.find(s=>Math.abs(s.freq-f)<=1);
      [...presets.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(stations[i]===station)));
      save.disabled=!this.actor || !station;
      if(!station){signal.textContent='Rauschen … Dreh am Rad oder tippe auf eine der drei Frequenzen.';return;}
      if(d.aktion==='sender'){
        signal.append(make('p',station.uwe));
        const ask=button('Nach der Blumenkarte fragen',()=>{
          signal.replaceChildren(make('p',flowerQuestion),make('p',station.flowers));
          const listen=listenButton(station.flowers);if(listen)signal.append(listen);
        });
        ask.disabled=!this.actor;signal.append(ask);
      }else if(d.aktion==='echo'){
        const phrase=tapedStart+' '+station.ending.replace('… ','');
        signal.append(make('p',phrase,'funk-sentence'));
        const listen=listenButton(phrase);if(listen)signal.append(listen);
      }else{
        signal.append(make('p',station.call));
      }
    };
    dial.onchange=()=>this.send('drehen',{frequenz:Number(dial.value)});
    dial.oninput();
  }
}

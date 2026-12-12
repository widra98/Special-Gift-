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
  {freq:84, tones:[392,294,523], ending:'… porentief reine Fliesen.',contact:'Trudchen'},
  {freq:94, tones:[294,523,392], ending:'… das alleinige Sorgerecht für beide Hamster.',contact:'Uwe'},
  {freq:103, tones:[523,392,294], ending:'… dass ich mich bei Trudchen entschuldige.',contact:'Rechtsabteilung'}
];
const games={
  sender:{title:'Wo funkt Uwe?', hint:'Hör dir Uwes Signal an. Dreh dann am Rad und hör in die Sender rein. Welcher spielt dieselben drei Töne?'},
  echo:{title:'Uwes gerissenes Tonband', hint:'Drei Enden sind auf dem Band gelandet. Welches Versprechen wollte Uwe Trudchen geben?'},
  portal:{title:'Portal zu Uwe', hint:'Uwes Signal steht. Öffne das Portal und schick ihm Trudchens Nachricht.'},
  knopf:{title:'Ricks letzter Funkspruch', hint:'„Finger weg vom grünen Knopf!“ Wer soll die Warnung übermitteln?'}
};
const tapedStart='Herr Haschenz, wenn Sie mich hier rausholen, verspreche ich Ihnen';
class FunkAudio {
  async play(tones) {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!this.ctx || this.ctx.state==='closed')this.ctx=new Audio();
    await this.ctx.resume();
    this.stop();
    this.sources=[];
    tones.forEach((hz,i)=>{
      const start=this.ctx.currentTime+.04+i*.40;
      const tone=this.ctx.createOscillator(),gain=this.ctx.createGain();
      tone.frequency.value=hz;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.14,start+.03);
      gain.gain.exponentialRampToValueAtTime(.001,start+.31);
      tone.connect(gain);gain.connect(this.ctx.destination);
      tone.onended=()=>{tone.disconnect();gain.disconnect();};
      tone.start(start);tone.stop(start+.32);this.sources.push(tone);
    });
  }
  stop(){
    for(const tone of this.sources||[]){try{tone.stop();}catch{}}
    this.sources=[];
  }
}
const berlinTime=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});

export class Dimensionsfunk {
  constructor(api) {
    this.api=api;this.audio=new FunkAudio();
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
    this.audio.stop();this.serial++;this.revision=0;this.pending=0;this.loading=false;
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
    this.audio.stop();this.deviceDialog?.remove();this.deviceDialog=null;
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
      const task={10:'Uwes Funksignal',11:'Uwes unterbrochener Funkspruch',22:'Richards Sendestation'}[d.stand];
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
    const gameTitle=games[d.aktion].title;
    dialog.setAttribute('aria-label',d.aktion==='sender'?'Funkgerät':gameTitle);
    dialog.addEventListener('close',()=>this.audio.stop());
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
    const launcher=button(d.aktion==='sender'?'Funkgerät öffnen':gameTitle,open);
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
    if(d.aktion==='echo'){
      const preview=make('blockquote',tapedStart+' …');
      const choices=make('div',null,'funk-choices');
      let selected=null;
      const send=button('Satz an Trudchen schicken',()=>this.send('echo',{frequenz:selected.freq}));
      send.disabled=true;
      for(const station of stations){
        const choice=button(station.ending,()=>{
          selected=station;this.message('');
          preview.textContent=tapedStart+' '+station.ending.slice(2);
          for(const el of choices.children)el.setAttribute('aria-pressed',String(el===choice));
          send.disabled=false;
        });
        choice.disabled=!this.actor;choice.setAttribute('aria-pressed','false');choices.append(choice);
      }
      panel.append(preview,choices,send);return;
    }
    if(d.aktion==='portal'){
      panel.append(make('blockquote','„Bleiben Sie, wo Sie sind. Wir holen Sie da raus.“'));
      const open=button('Portal verbinden und Uwe anfunken',()=>this.send('portal',{frequenz:94,richtung:'zurueck'}));
      open.disabled=!this.actor;panel.append(open);return;
    }
    if(d.aktion==='knopf'){
      for(const station of stations){
        const send=button('Über '+station.contact+' funken',()=>this.send('knopf',{frequenz:station.freq}));
        send.disabled=!this.actor;panel.append(send);
      }
      return;
    }
    const play=tones=>this.audio.play(tones).catch(()=>this.message('Die Tonwiedergabe konnte nicht starten. Tippe erneut auf Anhören und prüfe die Medienlautstärke.'));
    panel.append(button('Uwes Signal anhören',()=>play(stations[1].tones)));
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
    const save=button('Diesen Sender verbinden',()=>this.send(d.aktion,{frequenz:Number(dial.value)}));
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
      signal.append(button('Sender anhören',()=>play(station.tones)));
    };
    dial.onchange=()=>this.send('drehen',{frequenz:Number(dial.value)});
    dial.oninput();
  }
}

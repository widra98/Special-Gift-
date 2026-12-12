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
const channels=[
  {freq:84,voice:'Trudchen, Geschäftsführung. Ich habe das Chaos alphabetisch sortiert. Jetzt beginnt es mit A.',reply:'Blumenkarte? Die läuft bei uns unter B. Oder K. Moment.',tones:[2,1,0]},
  {freq:94,voice:'Falls das hier die Hotline ist: Ich bin seit drei Dimensionen der nächste freie Mitarbeiter.',reply:'Wenn Sie jetzt auch noch mit dieser Unterschrift anfangen, bleibe ich hier.',tones:[1,0,2]},
  {freq:103,voice:'Sie hören die Wartemusik der Rechtsabteilung. Unsere Öffnungszeiten sind Gegenstand eines laufenden Verfahrens.',reply:'Für Unterschriften wählen Sie die Raute. Für Rosen die andere Raute.',tones:[0,2,1]}
];
const targetTones=[0,2,1];
const noteNames=['tief','mittel','hoch'];
const textPattern=pattern=>pattern.map(n=>noteNames[n]).join(' · ');
function playNotes(pattern,lamps) {
  const Audio=window.AudioContext||window.webkitAudioContext;
  let ctx;
  try { if(Audio){ctx=new Audio();void ctx.resume().catch(()=>{});} }catch{}
  pattern.forEach((n,i)=>{
    const lamp=lamps.children[i];
    if(lamp)lamp.animate([{opacity:.3},{opacity:1,transform:'scale(1.12)'},{opacity:.4}],{duration:420,delay:i*490});
    if(!ctx)return;
    const start=ctx.currentTime+.04+i*.49;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.value=[294,392,523][n];osc.connect(gain);gain.connect(ctx.destination);
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.07,start+.03);
    gain.gain.exponentialRampToValueAtTime(.001,start+.33);osc.start(start);osc.stop(start+.35);
  });
  if(ctx)setTimeout(()=>{void ctx.close().catch(()=>{});},1850);
}
function notes(pattern,label) {
  const box=make('div',null,'funk-notes'),lamps=make('span');
  lamps.setAttribute('aria-label',textPattern(pattern));
  pattern.forEach(n=>lamps.append(make('i',noteNames[n])));
  box.append(button(label,()=>playNotes(pattern,lamps)),lamps);return box;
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
    const sameStep=this.data?.stand===d.stand && this.data?.lauf===d.lauf;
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
    if(d.warte==='mittag')this.root.append(make('p','Uwes Frequenz ist gespeichert. Ab 13 Uhr ist der Rückkanal besetzt.'));
    if(d.warte==='abend')this.root.append(make('p','Das Portal lädt. Ab 18 Uhr ist die Verbindung stabil.'));
    if(d.warte==='still')this.root.append(make('p','Funkstille.','rose-typing'));
    const controls=make('div',null,'funk-controls');this.root.append(controls);
    if(['sender','echo','portal'].includes(d.aktion)){
      if(this.actor)this.device(d,reopenDevice);
      else if(d.aktion==='portal')this.bridge(controls);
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
    const portal=d.aktion==='portal';
    const dialog=make('dialog',null,'funk-device');
    this.deviceDialog=dialog;
    dialog.setAttribute('aria-label',portal?'Portal verbinden':'Funkgerät');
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
    const launcher=button(portal?'Portal öffnen':'Funkgerät öffnen',open);
    launcher.className='primary funk-launcher';
    this.root.prepend(launcher);
    dialog.append(close);
    if(portal)this.bridge(dialog);else this.radio(dialog,d);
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
    const echo=d.aktion==='echo';
    const panel=make('section',null,'funk-radio');box.append(panel);
    panel.append(make('h2','Dimensionsfunk'),make('p',echo?'Finde den Sender mit Mortys Tonfolge.':'Dreh durch die Sender und finde unseren Uwe.'));
    if(echo)panel.append(notes(targetTones,'Mortys Signal anhören'));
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
    dial.oninput=()=>{
      const f=Number(dial.value);out.textContent=f+' MHz';knob.style.setProperty('--winkel',((f-80)*9-135)+'deg');
      signal.replaceChildren();
      const station=channels.find(s=>Math.abs(s.freq-f)<=1);
      if(!station){signal.textContent='· · · Rauschen · · ·';return;}
      if(echo)signal.append(notes(station.tones,'Sendersignal anhören'));
      else {
        signal.append(make('p',station.voice));
        const reply=make('p');
        signal.append(button('Nach der Blumenkarte fragen',()=>{reply.textContent=station.reply;}),reply);
      }
    };
    dial.onchange=()=>this.send('drehen',{frequenz:Number(dial.value)});
    dial.oninput();
    const save=button(echo?'Rückfrequenz speichern':'Das ist unser Uwe',()=>this.send(d.aktion,{frequenz:Number(dial.value)}));
    save.disabled=!this.actor;panel.append(save,make('p',echo?'Speicher 1 · Uwes Sender ✓':'Speicher 1 · frei'));
  }
  bridge(box) {
    const panel=make('section',null,'funk-radio');box.append(panel);
    panel.append(make('h2','Portal verbinden'),make('p','Speicher 1 · Uwes Sender ✓　 Speicher 2 · Rückkanal ✓'));
    const label=make('label','Richtung wählen'),dir=document.createElement('select');
    dir.add(new Option('Uwes Sender → Rückkanal','zurueck'));dir.add(new Option('Rückkanal → Uwes Sender','hin'));
    label.append(dir);panel.append(label);
    const reply=make('p');
    dir.onchange=()=>{reply.textContent='';};
    const listen=button('In das Portal reinhören',()=>{reply.textContent=dir.value==='zurueck'?'„Herr Haschenz? Wenn Sie jetzt nicken, sehe ich das immer noch nicht.“':'Eine Kaffeemühle springt an. Jemand fragt nach Hafermilch.';});
    const go=button('Uwe zurückholen',()=>this.send('portal',{richtung:dir.value}));
    go.disabled=dir.disabled=!this.actor;panel.append(listen,reply,go);
  }
}

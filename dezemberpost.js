const chats = {
  19: {
    intro: [
      ['Trudchen','Uwe, ich hab gerade deine Hinweise von gestern gelesen. Meintest du mit „Menschen, die sich so komisch bewegen“ … tanzen?'],
      ['Uwe','Ja. Beschreib du mal Tanzen, ohne Tanzen zu sagen.'],
      ['Trudchen','Und dafür hast du eine Stunde gebraucht?'],
      ['Uwe','Ich fand „Es gibt Glühwein“ dafür ausgesprochen präzise.'],
      ['Kira','Schatz, für heute darfst du dir aussuchen, von wem du deinen Hinweis möchtest. Von Uwe oder von mir? ❤️']
    ],
    a: [['Richard','Einen von Uwe noch 😂'],['Uwe','Also. Es wiegt fast nichts. Wenn du wissen willst, was drin ist, bringt Schütteln dich auch nicht weiter. Und wenn Kira damit an meine Füße will, zieh ich aus.'],['Trudchen','Du hast gar keine Füße, Uwe.'],['Uwe','Dann kann ich ja bleiben.']],
    b: [['Richard','Lieber von dir ❤️'],['Kira','Mein Hinweis? Ich freu mich am meisten darauf, rauszufinden, was sich für dich schön anfühlt. ❤️']],
    end: ['Kira','Komm mal zu mir, Schatz. Das kleine Säckchen ist für uns. Lies mal die Karte, die dabeiliegt. ❤️']
  },
  20: {
    intro: [
      ['Trudchen','Richard, wir packen die Weihnachtsgeschenke. Da du jetzt Elf auf Probe bist, darfst du dieses Jahr zum ersten Mal mitentscheiden, was ins Päckchen kommt.'],
      ['Uwe','Moment. Gestern hieß es noch, ich darf das machen.'],
      ['Trudchen','Uwe, du bist eine Gurke. Ich hab dich vorhin kurz neben die Päckchen gelegt und schon hat dir jemand eine Schleife umgebunden.'],
      ['Uwe','Die hätte ich übrigens gern wieder. Grün und Gold steht mir.'],
      ['Trudchen','Außerdem stand letztes Jahr auf jedem deiner Bewertungszettel nur „Nehm ich“.'],
      ['Uwe','Und? Hat sich einer beschwert, der mich beschenkt hat?']
    ],
    a: [['Richard','Was genau soll ich prüfen?'],['Trudchen','Erst rätst du, was du vor dir hast. Dann sagst du in deinen eigenen Worten, ob du dich an Weihnachten drüber freuen würdest.'],['Uwe','„Nehm ich“ sind übrigens meine eigenen Worte.']],
    b: [['Richard','Verstanden. Wo muss ich unterschreiben?'],['Uwe','Endlich mal einer, der genauso arbeitet wie ich.'],['Trudchen','Die Zettel sind für dein Urteil, Richard. Wenn ich wissen will, wie du unterschreibst, frag ich die Rechtsabteilung.']],
    end: ['Kira','Ich hab die Nummern schon verteilt, Schatz. Komm zu mir, dann fangen wir mit der Eins an. ❤️']
  }
};
const wishes=['Kuscheln','Eine Massage','Mit den Federn ausprobieren','Zusammen baden','Eine Runde spazieren','In Ruhe reden','Musik hören und nah sein','Ein langer Kuss'];
const $=id=>document.getElementById(id);
function el(tag,text,cls) {
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function btn(label,fn) {
  const node=el('button',label,'secondary');
  node.type='button'; node.onclick=fn;
  return node;
}
function input(label,max,value='') {
  const wrap=el('label'), control=el('textarea');
  control.rows=3; control.maxLength=max; control.value=value;
  wrap.append(el('span',label),control);
  return [wrap,control];
}
function bubble([sender,text],kira) {
  const mine=kira?sender!=='Richard':sender==='Richard';
  const node=el('article',null,mine?'elf-bubble elf-own':'elf-bubble');
  node.append(el('strong',sender),el('p',text));
  return node;
}
const dialogs='rq_dezember_dialog', pair='rq_paarwunsch', tasting='rq_geschenkprobe';
export class DezemberPost {
  constructor(api) {
    this.api=api;
    this.post=$('dezPost');
    this.serial=0;
    window.addEventListener('dezember-post',e=>{this.focusDay=e.detail;});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.read();});
    window.addEventListener('online',()=>this.read());
    setInterval(()=>{if(!document.hidden)this.read();},6000);
  }
  get kira(){return this.user?.person==='kira';}
  route(view,user) {
    if(view===this.view && user?.id===this.user?.id)return;
    const changed=user?.id!==this.user?.id;
    this.serial++; this.busy=false; this.loading=false;
    this.user=user;this.view=view;this.key=null;
    this.nextPair=null;
    if(changed){
      this.focusDay=null;
      $('paarTile').hidden=$('probeTile').hidden=true;
      $('probeTile').querySelector('strong').textContent=$('probeTitel').textContent='Geschenkeprüfung';
    }
    this.post.replaceChildren();$('paarPanel').replaceChildren();$('probePanel').replaceChildren();
    this.read();
  }
  active(){return this.user && ['menu','kundendienst','paarzeit','geschenkepruefung'].includes(this.view);}
  get rpc(){return this.view==='paarzeit'?pair:this.view==='geschenkepruefung'?tasting:dialogs;}
  get root(){return this.view==='paarzeit'?$('paarPanel'):this.view==='geschenkepruefung'?$('probePanel'):this.post;}
  async read() {
    if(!this.active() || this.busy || this.loading)return;
    const token=this.serial;
    this.loading=true;
    try{
      const data=await this.api.rpc(this.rpc,{aktion:'lesen'});
      if(this.serial===token){this.clearError();this.render(data);}
    }catch(e){if(token===this.serial)this.error(e);}
    finally{if(token===this.serial)this.loading=false;}
  }
  error(e){
    if(this.view==='menu')return;
    this.clearError();
    const msg=el('p',e.message||'Die Verbindung ist unterbrochen.','status error');
    msg.dataset.dezError='';msg.setAttribute('role','alert');this.root.append(msg);
  }
  clearError(){this.root.querySelector('[data-dez-error]')?.remove();}
  async write(action,data) {
    if(this.busy)return false;
    const token=++this.serial;
    this.busy=true;this.loading=false;
    try{
      const result=await this.api.rpc(this.rpc,{aktion:action,daten:data});
      if(this.serial!==token)return false;
      this.clearError();this.key=null;this.render(result);return true;
    } catch(e){if(this.serial===token)this.error(e);return false;}
    finally{if(token===this.serial)this.busy=false;}
  }
  render(data){
    const key=JSON.stringify(data);
    if(key===this.key)return;
    this.key=key;
    if(this.rpc===pair){this.drawPair(data);return;}
    if(this.rpc===tasting){this.drawTasting(data);return;}
    $('paarTile').hidden=!data.tage[19]?.bereit;
    $('probeTile').hidden=!(this.kira || data.tage[20]?.wahl);
    $('probeTile').querySelector('strong').textContent=data.gestartet?'Käseprobe':'Geschenkeprüfung';
    if(this.view!=='kundendienst')return;
    this.post.replaceChildren();
    for(const [date,state] of Object.entries(data.tage)){
      const day=Number(date), chat=chats[day];
      const heading=el('p',day+'. Dezember','rose-notice');heading.id='post-'+day;heading.style.scrollMarginTop='6rem';
      this.post.append(heading,...chat.intro.map(line=>bubble(line,this.kira)));
      if(state.wahl){
        this.post.append(...[...chat[state.wahl],chat.end].map(line=>bubble(line,this.kira)));
        if(day===19 && !state.bereit && !this.kira)this.post.append(btn('Karte gelesen ❤️',()=>this.write('karte',{tag:19})));
        if((day===19 && state.bereit)||day===20){
          const go=el('a',day===19?'Worauf hast du Lust?':data.gestartet?'Zur Käseprobe':'Zur Geschenkeprüfung','secondary');
          go.href=day===19?'#paarzeit':'#geschenkepruefung';this.post.append(go);
        }
      } else if(!this.kira){
        const choices=el('div',null,'elf-choices');
        for(const choice of ['a','b'])choices.append(btn(chat[choice][0][1],()=>this.write('wahl',{tag:day,wahl:choice})));
        this.post.append(choices);
      }
    }
    if(this.focusDay)this.scrollToDay();
  }
  scrollToDay(){
    const heading=this.post.querySelector('#post-'+this.focusDay);
    if(!heading || this.view!=='kundendienst')return;
    if(heading.isConnected){heading.scrollIntoView({block:'start'});this.focusDay=null;}
    else setTimeout(()=>this.scrollToDay(),150);
  }
  drawPair(data){
    const root=$('paarPanel');
    root.replaceChildren();
    if(data.gemeinsam && this.nextPair!==data.runde+1){
      root.append(el('h2','Das wünschen wir uns beide'),el('p',data.gemeinsam.join(' · ')||'Heute habt ihr unterschiedliche Wünsche gewählt.'));
      root.append(btn('Neue Runde',()=>{this.nextPair=data.runde+1;this.drawPair(data);}));
      return;
    }
    if(data.meine && !data.gemeinsam){
      root.append(el('p','Deine Wünsche sind gespeichert. Sobald ihr beide gewählt habt, seht ihr eure gemeinsamen Wünsche.'));return;
    }
    const round=data.gemeinsam?data.runde+1:data.runde;
    const group=el('div',null,'elf-choices'), selection=new Set();
    root.append(el('p','Such dir bis zu drei Dinge aus, auf die du gerade Lust hast. Ihr seht später nur eure gemeinsamen Wünsche.'),group);
    const save=btn('Wünsche speichern',()=>this.write('wählen',{runde:round,wuensche:[...selection]}));
    save.disabled=true;
    for(const w of wishes){
      const label=el('label'),check=el('input');check.type='checkbox';check.style.width='auto';
      check.onchange=()=>{
        if(check.checked)selection.add(w);else selection.delete(w);
        save.disabled=!selection.size;
        for(const item of group.querySelectorAll('input'))item.disabled=!item.checked && selection.size===3;
      };
      label.append(check,document.createTextNode(' '+w));group.append(label);
    }
    root.append(save);
  }
  drawTasting(data){
    const root=$('probePanel');
    const draft=root.querySelector('[data-sorten]')?.value;
    root.replaceChildren();
    $('probeTitel').textContent=data.gestartet?'Käseprobe':'Geschenkeprüfung';
    if(!data.gestartet){
      if(!this.kira){root.append(el('p','Alles bereit? Kira gibt euch das Startzeichen.'));return;}
      const [label,control]=input('Käsesorten in der Reihenfolge der Nummern, eine Sorte pro Zeile',7260,draft??(data.sorten||[]).join('\n'));
      control.rows=6;control.dataset.sorten='';
      const list=()=>control.value.split('\n').map(s=>s.trim()).filter(Boolean);
      root.append(label);
      const note=el('p','','status');note.setAttribute('role','status');
      root.append(btn('Sorten speichern',async()=>{
        if(await this.write('vorbereiten',{sorten:list()})){
          const saved=el('p','Auswahl gespeichert.','status');saved.setAttribute('role','status');root.append(saved);
        }
      }));
      const start=btn('Verkostung starten',()=>this.write('starten',{sorten:list()}));
      start.disabled=!data.bereit;root.append(start);
      if(!data.bereit)note.textContent='Du kannst die Sorten schon vorbereiten. Der Start wird frei, sobald Richard im Chat geantwortet hat.';
      root.append(note);return;
    }
    const current=data.proben.find(p=>!p.antworten);
    if(current){
      root.append(el('h2','Käseprobe Nr. '+current.nr));
      if(current.abgegeben)root.append(el('p','Dein Urteil ist gespeichert. Die Auflösung erscheint, sobald ihr beide fertig seid.'));
      else{
        const [guessLabel,guess]=input('Welche Sorte vermutest du?',180);
        const [ratingLabel,rating]=input('Wie schmeckt sie dir? Dein Urteil in eigenen Worten',1200);
        const form=el('form'); if(!this.kira){guess.required=true;form.append(guessLabel);}
        rating.required=true;
        const save=el('button','Urteil abgeben','primary');save.type='submit';form.append(ratingLabel,save);
        form.onsubmit=e=>{e.preventDefault();this.write('urteil',{nr:current.nr,tipp:guess.value,urteil:rating.value});};root.append(form);
      }
    } else {
      root.append(el('h2','Welche Sorte kommt ins Weihnachtspäckchen?'));
      if(data.favoriten){
        for(const [role,nr] of Object.entries(data.favoriten)){
          root.append(el('p',(role==='kira'?'Kiras':'Richards')+' Favorit: '+data.proben.find(p=>p.nr===nr).sorte));
        }
      }else if(data.mein_favorit)root.append(el('p','Dein Favorit steht fest. Die gemeinsame Auflösung folgt, sobald ihr beide gewählt habt.'));
      else for(const p of data.proben)root.append(btn(p.nr+'. '+p.sorte,()=>this.write('favorit',{nr:p.nr})));
    }
    for(const p of data.proben.filter(p=>p.antworten).reverse()){
      const card=el('article',null,'elf-post');
      card.append(el('h3',p.nr+'. '+p.sorte),el('p','Richards Tipp: '+p.antworten.richard.tipp),
        el('p','Richards Urteil: '+p.antworten.richard.urteil),el('p','Kiras Urteil: '+p.antworten.kira.urteil));
      root.append(card);
    }
  }
}

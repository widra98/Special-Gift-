import { mountReference } from './fotoduell.js?v=20261211';
const routes = {menu:'menu', kundendienst:'service', rechtsabteilung:'recht', elfenweiterbildung:'feed'};
const panels = {service:'elfService', recht:'elfLaw', feed:'elfSchool'};
const reactions = {hoch:'👍 Gefällt mir', runter:'👎 Gefällt mir nicht', reden:'💬 Darüber reden'};
const $ = id => document.getElementById(id);
function el(tag, text, cls) {
  const x = document.createElement(tag);
  if (text) x.textContent = text;
  if (cls) x.className = cls;
  return x;
}
function button(label, fn, cls='secondary') {
  const b = el('button',label,cls);
  b.type = 'button'; b.onclick = fn;
  return b;
}
function field(name, control) {
  const label = el('label');
  label.append(el('span',name),control);
  return label;
}
function link(text, href) {
  const a = el('a',text,'btn-back');
  a.href = href; return a;
}
const invitation = 'Super, danke dass wir Sie dafür einspannen dürfen! Aber vorher müssen Sie natürlich eine Schulung machen um unsere ganz sensiblen Elfen besser zu verstehen und sich selbst natürlich auch.';

export class ElfDesk {
  constructor(api, refreshPoints) {
    this.api = api;
    this.dezVerlauf = $('dezVerlauf');
    this.refreshPoints = refreshPoints;
    this.serial = 0;
    this.reset();
    document.addEventListener('visibilitychange', () => {
      clearTimeout(this.roseTimer);
      this.roseTimer = null;
      if (!document.hidden && this.view === 'service') void this.read();
    });
    setInterval(() => {
      if (this.user && this.view && !document.hidden) void this.read();
    }, 8500);
  }
  leave() {
    clearTimeout(this.roseTimer);
    this.roseTimer = null;
    this.roseStep = null;
    this.resumeRose = false;
    this.serial++;
    this.welcome?.dialog?.remove();
    this.welcome = null;
    this.stopAudio();
    this.key = '';
    this.pending = null;
    this.busy = false;
    this.loading = false;
    this.status = null;
    this.feed = null;
    this.cardCache = new Map();
    for (const id of Object.values(panels)) $(id).replaceChildren();
  }
  reset() {
    this.leave(); this.view = null; this.user = null;
    this.drafts = {}; this.sender = 'Kira';
    $('duellTile').hidden = $('elfServiceTile').hidden = $('elfSchoolTile').hidden = true;
  }
  async route(name,user) {
    if (!user) return;
    if (user.id !== this.user?.id) { this.reset(); this.user = user; }
    const next = routes[name];
    if (this.view !== next) { this.leave(); this.view = next; }
    if (next) await this.read();
  }
  get editor() { return this.user?.person === 'kira'; }
  message(text) {
    if (!this.status && panels[this.view]) {
      this.status = el('p','','status');
      this.status.setAttribute('role','status');
      $(panels[this.view]).prepend(this.status);
    }
    if (this.status) this.status.textContent = text;
  }
  get chatRpc() {
    return this.view === 'menu' || this.view === 'service' ? 'rq_appell' : 'rq_elf9';
  }
  async read() {
    if (this.busy || this.loading) return;
    const token = this.serial;
    this.loading = true;
    try {
      const data = await this.api.rpc(this.chatRpc,{daten:{view:this.view}});
      if (token === this.serial) this.draw(data);
    } catch (e) { if (token === this.serial) this.message(e.message); }
    finally { if (token === this.serial) this.loading = false; }
  }
  async write(action, data, after, prepare) {
    if (this.busy) return;
    const token = ++this.serial;
    this.loading = false; this.busy = true;
    const identity = JSON.stringify([action,data]);
    if (identity !== this.pending?.identity) this.pending = {identity,op:crypto.randomUUID()};
    const args = {...data, view:this.view, op:this.pending.op};
    if (!['rosenpost','appellpost'].includes(action)) this.message('Wird gespeichert …');
    try {
      if (prepare) await prepare();
      if (this.serial !== token) return;
      const result = await this.api.rpc(this.chatRpc,{aktion:action,daten:args});
      if (this.serial !== token) return;
      this.pending = null;
      this.message('');
      after?.();
      this.key = '';
      this.draw(result);
      if (action === 'tausch') void this.refreshPoints();
    } catch (e) { if (token === this.serial) this.message(e.message); }
    finally { if (token === this.serial) this.busy = false; }
  }
  async checkWelcome() {
    if (this.welcome) return;
    const state = {};
    this.welcome = state;
    try {
      const pending = await this.api.rpc('rq_elf9_willkommen', {});
      if (this.welcome !== state || !pending) return;
      const dialog = el('dialog', '', 'elf-welcome');
      state.dialog = dialog;
      const title = el('h2', 'Willkommen zur Elfenweiterbildung, Herr Haschenz!');
      title.id = 'elfWelcomeTitle';
      dialog.setAttribute('aria-labelledby', title.id);
      const status = el('p');
      status.setAttribute('role','status');
      const dismiss = async () => {
        if (ok.disabled) return;
        ok.disabled = true;
        try {
          await this.api.rpc('rq_elf9_willkommen', {gelesen:true});
          if (this.welcome !== state) return;
          dialog.close();
          dialog.remove();
        } catch {
          status.textContent = 'Das Schließen konnte nicht gespeichert werden. Versuche es bitte noch einmal.';
          ok.disabled = false;
        }
      };
      const ok = button('Verstanden', dismiss, 'primary');
      dialog.oncancel = event => { event.preventDefault(); void dismiss(); };
      dialog.append(title,
        el('p','👍 heißt „Gefällt mir“, 👎 heißt „Gefällt mir nicht“ und mit 💬 sagst du: „Darüber möchte ich reden.“'),
        el('p','Für jeden Beitrag, auf den du reagierst, bekommst du einen Punkt. Auch Widerspruch wird hier bezahlt. 😉 Du kannst deine Meinung später ändern.'),
        el('p','Je 10 Weiterbildungspunkte kannst du gegen einen Prämienpunkt tauschen oder für später sammeln. Vielleicht gibt es hier bald noch eine Überraschung 👀 und natürlich wollen wir Trickser nicht belohnen, deshalb gibt es hin und wieder eine kleine Leistungskontrolle! Juhuuuuu'),
        status, ok);
      document.body.append(dialog);
      dialog.showModal();
    } catch {
      if (this.welcome === state) this.welcome = null;
    }
  }
  scheduleRose(data) {
    const isAppell = data.appellstand != null;
    const step = isAppell ? 'appell' + data.appellstand : data.rosenstand;
    if (this.roseStep !== step) {
      clearTimeout(this.roseTimer);
      this.roseTimer = null;
    }
    this.roseStep = step;
    if (this.editor || !data.tippt || this.roseTimer || document.hidden) return;
    this.roseTimer = setTimeout(() => {
      this.roseTimer = null;
      if (!document.hidden && this.view === 'service') void this.write(isAppell ? 'appellpost' : 'rosenpost', {stand:isAppell ? data.appellstand : data.rosenstand});
    }, 2000);
  }
  draw(data) {
    if ('fotoduell' in data) $('duellTile').hidden = !data.fotoduell;
    const rosePaused = data.fotoduell && data.rosenstand != null && data.rosenstand < 21 && !this.resumeRose;
    if (rosePaused) data = {...data,tippt:null};
    if ('rosenzeit' in data || data.service !== 'zu') $('elfServiceTile').hidden = data.service === 'zu' && !data.rosenzeit && $('elfServiceTile').dataset.gang !== 'true';
    $('elfSchoolTile').hidden = !this.editor && !data.schule;
    if (!panels[this.view]) return;
    if (this.view === 'feed' && data.schule && !this.editor) void this.checkWelcome();
    const newRoseStep = this.view === 'service' && (data.appellstand != null ? 'appell'+data.appellstand !== this.roseStep : data.rosenstand != null && data.rosenstand !== this.roseStep);
    if (this.view === 'service') this.scheduleRose(data);
    const key = JSON.stringify(data);
    if (key === this.key) return;
    this.key = key;
    const root = $(panels[this.view]);
    if (this.view === 'feed' && (data.schule || this.editor)) {
      if (!this.feed) {
        root.replaceChildren(); this.status = null;
        this.setupFeed(root,data.heute);
      }
      this.renderPosts(data); return;
    }
    const previousTail = root.querySelector('.rose-tail');
    const followRose = newRoseStep && (!previousTail || previousTail.getBoundingClientRect().top < innerHeight + 60);
    root.replaceChildren(); this.status = null;
    if (this.view === 'feed') { root.append(el('p','Die Einladung steht noch aus.')); return; }
    const step = data[this.view];
    if (step === 'zu' && data.rosenstand == null && data.appellstand == null && !data.fotoduell) {
      if (this.view === 'service') root.append(this.dezVerlauf);
      return;
    }
    const log = el('div','','elf-log');
    log.setAttribute('role','log');
    const box = el('div','','elf-post');
    let inserted = false;
    for (const msg of data.chat) {
      if (msg.sender === 'System') {
        log.append(el('p',msg.text,'rose-notice')); continue;
      }
      if (msg.sender === 'Personalstelle' && data.ausweis) {
        const card = el('figure','','duell-card');
        card.append(el('figcaption', msg.text));
        mountReference(card,this.api);
        log.append(card);
        continue;
      }
      const own = this.editor ? msg.sender !== 'Richard' : msg.sender === 'Richard';
      const b = el('div','',own ? 'elf-bubble elf-own' : 'elf-bubble');
      b.append(el('strong',msg.sender),el('p',msg.text)); log.append(b);
      if (this.view === 'service' && !inserted && msg.sender === 'Kira' && msg.text.includes('Das mit dem Bart entscheide heute ich.')) {
        log.append(this.dezVerlauf); inserted = true;
      }
    }
    if (this.view === 'service' && !inserted) log.append(this.dezVerlauf);
    box.append(log); root.append(box);
    if (this.view !== 'service' && data.schule) box.append(link('Zur Elfenweiterbildung','#elfenweiterbildung'));
    if (this.view === 'service' && data.fotoduell) {
      if (step === 'zu' && data.rosenstand == null) return;
      if (rosePaused && !this.editor) {
        box.append(button('Rosenpost weiterlesen',()=>{this.resumeRose=true;this.key='';void this.read();}));
        return;
      }
    }
    if (this.view === 'service' && (data.rosenstand != null || data.appellstand != null)) {
      const tail = el('div','','rose-tail');
      box.insertBefore(tail, log.nextSibling);
      if (data.tippt && !this.editor) {
        const status = el('p',data.tippt + ' tippt …','rose-typing');
        status.setAttribute('role','status');
        tail.append(status);
      }
      if (!this.editor && data.auswahl) {
        const choices = el('div','','elf-choices');
        for (const text of data.auswahl) choices.append(button(text,()=>this.write('appellwahl',{stand:data.appellstand,text})));
        tail.append(choices);
      }
      if (!this.editor && data.rosenstand === 18) {
        const choices = el('div','','elf-choices');
        for (const text of ['Ja na klar, Uwe wollen wir mal darüber reden?', 'Ich bin mir nicht sicher, ob ich der Richtige dafür bin...']) {
          choices.append(button(text,()=>this.write('rosenwahl',{stand:18,text})));
        }
        tail.append(choices);
      }
      if (followRose && !this.editor) tail.scrollIntoView({block:'nearest'});
      if (step === 'zu' || (!this.editor && (data.appellstand != null || data.rosenstand < 21))) return;
    }
    const kanal = this.view;
    if (!this.editor && step === 'wahl') {
      const choices = el('div','','elf-choices');
      for (const text of ['7. Türchen? Heute ist der 9.??','Aber.. ach naja, ja schauen sie mal']) {
        choices.append(button(text,()=>this.write('wahl',{kanal,text})));
      }
      box.append(choices); return;
    }
    if (!this.editor && step === 'geschlossen') return;
    const form = el('form','','elf-compose');
    const input = el('textarea');
    input.maxLength = 4000; input.rows = 3; input.required = true;
    input.value = this.drafts[kanal] || '';
    input.oninput = () => { this.drafts[kanal] = input.value; };
    if (this.editor && kanal === 'service') {
      const select = el('select');
      for (const name of ['Kira','Uwe','Trudchen']) select.add(new Option(name,name));
      select.value = this.sender;
      select.onchange = () => { this.sender = select.value; };
      form.append(field('Senden als',select));
    }
    form.append(field('Deine Nachricht',input));
    const send = (action) => {
      if (!input.value.trim()) {input.focus(); return;}
      const sent = input.value;
      void this.write(action,{kanal,text:sent.trim(),sender:this.sender},()=>{
        if (this.drafts[kanal] === sent) this.drafts[kanal]='';
      });
    };
    form.onsubmit = e => {
      e.preventDefault();
      const standardInvite = this.editor && step === 'frei' && !data.schule && input.value.trim() === invitation;
      send(standardInvite ? 'einladen' : 'senden');
    };
    const normal = el('button','Nachricht senden','primary');normal.type='submit';form.append(normal);
    if (this.editor && step !== 'frei') form.append(button('Ab hier selbst antworten',()=>this.write('uebernehmen',{kanal})));
    if (this.editor && step === 'frei' && !data.schule) {
      form.append(button('Einladungstext einsetzen',()=>{input.value=invitation;input.oninput();input.focus();}),
        button('Senden & Weiterbildung freischalten',()=>send('einladen')));
    }
    box.append(form);
  }
  async storage(endpoint, options) {
    await this.api.refreshSession();
    const res = await this.api.fetch(this.api.url+'/storage/v1/'+endpoint,{
      ...options,cache:'no-store',credentials:'omit',
      headers:{apikey:this.api.key,Authorization:'Bearer '+this.api.session.access_token,...options.headers}
    });
    if (!res.ok) {
      const err = await res.json().catch(()=>({}));
      throw Object.assign(new Error(err.message || 'Die Datei konnte nicht übertragen werden.'),{duplicate:res.status===409 || err.error==='Duplicate' || err.statusCode==='409'});
    }
    return res;
  }
  stopAudio() {
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.stream?.getTracks().forEach(track=>track.stop());
    this.recorder=null;this.stream=null;
  }
  setupFeed(root,today) {
    const score = el('p','','panel');
    const trade = button('10 Weiterbildungspunkte gegen 1 Prämienpunkt tauschen',()=>this.write('tausch',{}));
    const list = el('div','','elf-class-feed');
    this.feed = {score,trade,list};
    if (this.editor) this.postForm(root,today);
    root.append(score);
    if (!this.editor) root.append(trade);
    root.append(list);
  }
  postForm(root,today) {
    const form = el('form','','panel elf-compose');
    const date = el('input'); date.type='date';date.required=true;date.value=today;
    const text = el('textarea'); text.rows=4;text.maxLength=5000;
    const file = el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/*';
    const note = el('p','','status');
    let post = crypto.randomUUID(), attachment = null, uploaded = false;
    const attach = blob => { attachment=blob; uploaded=false; post=crypto.randomUUID(); };
    file.onchange = () => { attach(file.files[0]);note.textContent=''; };
    form.append(el('h2','Beitrag erstellen'),field('Sichtbar ab (Berliner Datum)',date),
      field('Text',text),field('Bild, Video oder Audiodatei bis 50 MB',file));
    if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      const record = button('Sprachnachricht aufnehmen',async()=>{
        if (this.recorder?.state === 'recording') { this.recorder.stop();return; }
        record.disabled = true;
        try {
          const stream = await navigator.mediaDevices.getUserMedia({audio:true});
          if (!form.isConnected) {stream.getTracks().forEach(t=>t.stop());return;}
          this.stream = stream;
          const recorder = new MediaRecorder(stream);
          this.recorder=recorder;
          const chunks=[];
          recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
          recorder.onstop=()=>{
            stream.getTracks().forEach(t=>t.stop());
            if (!form.isConnected) return;
            attach(new Blob(chunks,{type:recorder.mimeType.split(';')[0]}));
            file.value='';file.disabled=false;submit.disabled=false;record.textContent='Sprachnachricht neu aufnehmen';
            note.textContent='Aufnahme bereit.';
          };
          recorder.start();file.disabled=true;submit.disabled=true;
          record.textContent='Aufnahme beenden';
        } catch(e) {this.stopAudio();note.textContent=e.message;}
        finally {record.disabled=false;}
      });
      form.append(record);
    }
    const submit=el('button','Beitrag speichern','primary');submit.type='submit';
    form.append(note,submit);
    form.onsubmit=async e=>{
      e.preventDefault();
      if (this.busy) return;
      if (!text.value.trim() && !attachment) {note.textContent='Bitte einen Text schreiben oder eine Datei hinzufügen.';return;}
      if (attachment?.size>52428800) {note.textContent='Die Datei darf höchstens 50 MB groß sein.';return;}
      const controls = Array.from(form.elements);controls.forEach(c=>c.disabled=true);
      const data={post,datum:date.value,text:text.value.trim(),medium:!!attachment};
      await this.write('beitrag',data,()=>{
        form.reset();date.value=today;attach(null);note.textContent='Beitrag gespeichert.';
      },async()=>{
        if (!attachment || uploaded) return;
        try {
          await this.storage('object/rq-elfenschule/'+post,{method:'POST',headers:{'Content-Type':attachment.type.split(';')[0]},body:attachment});
        } catch(err) {if(!err.duplicate)throw err;}
        uploaded=true;
      });
      controls.forEach(c=>c.disabled=false);
    };
    root.append(form);
  }
  async loadMedium(holder, post) {
    try {
      const response=await this.storage('object/sign/rq-elfenschule/'+post.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})});
      const {signedURL}=await response.json();
      if (!holder.isConnected) return;
      if (!signedURL?.startsWith('/object/sign/')) throw new Error('Ungültiger Medienlink.');
      const kind=post.medientyp.split('/')[0];
      const media=el(kind==='image'?'img':kind==='video'?'video':'audio');
      if(kind==='image')media.alt='Bild zum Beitrag';
      else {media.controls=true;media.preload='metadata';media.playsInline=true;}
      media.onerror=()=>holder.replaceChildren(button('Medium erneut laden',()=>this.loadMedium(holder,post)));
      media.src=this.api.url+'/storage/v1'+signedURL;
      holder.replaceChildren(media);
    } catch(e){if(holder.isConnected)holder.replaceChildren(el('p',e.message),button('Erneut laden',()=>this.loadMedium(holder,post)));}
  }
  renderPosts(data) {
    const {score,trade,list}=this.feed;
    score.textContent=(this.editor?'Richards Weiterbildungspunkte: ':'Deine Weiterbildungspunkte: ')+data.punkte;
    trade.disabled=data.punkte<10;
    if (!data.beitraege.length) {list.replaceChildren(el('p','Hier erscheint der erste Beitrag.'));return;}
    if (!this.cardCache.size) list.replaceChildren();
    for (const [i,p] of data.beitraege.entries()) {
      let card=this.cardCache.get(p.id);
      if (!card) {
        card=el('article','','panel');
        const date=new Intl.DateTimeFormat('de-DE',{dateStyle:'long',timeZone:'UTC'}).format(new Date(p.datum+'T12:00Z'));
        card.append(el('small',p.datum>data.heute?'Geplant für '+date:date));
        if(p.inhalt)card.append(el('p',p.inhalt));
        const holder=el('div'); if(p.medientyp)card.append(holder);
        const row=el('div','','elf-reactions');card.append(row);
        if (!this.editor) for(const [wert,label] of Object.entries(reactions)){
          const b=button(label,()=>this.write('reaktion',{post:p.id,wert}));
          b.dataset.wert=wert;row.append(b);
        }
        this.cardCache.set(p.id,card);
        list.insertBefore(card,list.children[i] || null);
        if(p.medientyp)void this.loadMedium(holder,p);
      }
      const row=card.querySelector('.elf-reactions');
      if(this.editor)row.textContent=p.reaktion?'Richard: '+reactions[p.reaktion]:'Noch keine Reaktion';
      else for(const b of row.children)b.setAttribute('aria-pressed',String(b.dataset.wert===p.reaktion));
    }
  }
}

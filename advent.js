import { showLegalDoor } from './rechtsabteilung.js?v=20261209-schule';
import { mountElfPost } from './elfenpost.js?v=20261206';
const element = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
function button(text, action, cls = 'secondary') {
  const node = element('button', text, cls);
  node.type = 'button';
  node.onclick = action;
  return node;
}
function field(parent, label, tag, value, maxLength) {
  const wrap = element('label'), input = element(tag);
  wrap.append(element('span', label), input);
  if (maxLength) input.maxLength = maxLength;
  if (value != null) input.value = value;
  parent.append(wrap);
  return input;
}
const formats = {
  jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif',
  mp4:'video/mp4', webm:'video/webm', mov:'video/quicktime', mp3:'audio/mpeg', m4a:'audio/mp4',
  ogg:'audio/ogg', opus:'audio/ogg', wav:'audio/wav', aac:'audio/aac', flac:'audio/flac'
};
const kinds = ['Nachricht','Aufgabe','Geschenkhinweis','Gutschein','Rätsel'];
const captions = ['Portal','Kaffeetasse','Waage','Badminton','Nordpol','Pommes','Zombie','Psychologie','Paar','Bundeswehr','Dönerspieße','Weihnachtsputz','Plätzchen','Berge','Strand','Käsefondue','Winterspaziergang','Süßigkeiten','Haustür','Burg','Wintertreffen','Hopfen','Flugreise','Weihnachtsbaum'];
const isDoenerDoor = d => d.slot === 11 && d.day === 8;
const bucket = 'rq-advent26';
const decemberDays = Array.from({length: 24}, (_, i) => i + 1);

export class AdventCalendar {
  constructor(api, onFeatureDoorOpen) {
    this.api = api;
    this.onFeatureDoorOpen = onFeatureDoorOpen;
    this.root = document.getElementById('adventPanel');
    this.serial = 0;
    this.urls = new Set();
    const wake = () => {
      if (!this.user || document.hidden) return;
      if (this.screen === 'board') void this.board();
      else if (this.waitingDoor) void this.door(this.waitingDoor);
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
  }
  route(name, user) {
    if (name !== 'advent') { if (this.user) this.reset(); return; }
    if (user.id === this.user?.id) return;
    this.reset(); this.user = user; void this.board();
  }
  clear() {
    clearTimeout(this.timer);
    this.waitingDoor = null;
    this.controller?.abort();
    this.controller = new AbortController();
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls.clear();
    this.root.replaceChildren();
    return ++this.serial;
  }
  reset() { this.clear(); this.user = null; this.screen = ''; this.state = null; }
  rpc(action, data = {}) { return this.api.rpc('rq_advent26', {p_action:action, p_data:data}); }
  issue(error, container = this.root) {
    const message = error?.status === 404 ? 'Der Adventskalender ist noch nicht in der Datenbank eingerichtet.' : error.message;
    const status = element('p', message, 'status error'); status.setAttribute('role','alert'); container.append(status);
  }
  heading(text, parent) {
    const h = element('h2', text, 'ad-title'); h.tabIndex = -1; parent.append(h); return h;
  }
  async board(notice = '', focusDay = null) {
    const ticket = this.clear();
    this.screen = 'board';
    this.root.append(element('p','Kalender wird geöffnet …','status'));
    try {
      const result = await this.rpc('list');
      if (ticket !== this.serial) return;
      this.state = result;
      this.root.replaceChildren();
      this.root.append(element('p', result.editor ?
        'Wähle ein Motiv und hinterlege ein Rätsel für Richard. Den Dezembertag kannst du später festlegen.' :
        'Ab Mitternacht erscheint die Zahl des nächsten eingeplanten Türchens. Löse sein Rätsel, um das Motiv zu enthüllen.', 'ad-intro'));
      if (!result.editor) {
        this.root.append(element('h2', 'Richards Favorites', 'ad-title ad-favorites'));
      }
      const grid = element('div',undefined,'ad-board');
      for (const door of result.doors) {
        grid.append(this.tile(door, result.editor, () => void this.door(door)));
      }
      this.root.append(grid);
      if (focusDay != null) grid.querySelector(`[data-day="${focusDay}"]`)?.focus();
      const count = result.doors.filter(d=>result.editor?d.ready:d.opened).length;
      this.root.append(element('p',result.editor ? `${count} von 24 Türchen eingeplant. Entwürfe bleiben für dich sichtbar.` :
        `${count} von 24 Türchen geöffnet.`, 'ad-note'));
      if (notice) this.root.append(element('p', notice, 'status success'));
      const remaining = Date.parse(result.next_midnight) - Date.parse(result.server_now);
      this.timer = setTimeout(() => { if (this.screen === 'board') void this.board(); }, Math.max(100, remaining+80));
    } catch (error) {
      if (ticket !== this.serial) return;
      this.root.replaceChildren(); this.issue(error); this.root.append(button('Erneut laden',()=>void this.board()));
    }
  }
  tile(door, editor, action) {
    const visible = editor || door.solved || door.opened;
    const day = editor || door.due ? door.day : null;
    const canOpen = editor || (day != null && door.due);
    const tile = button('', action, 'ad-door');
    tile.classList.toggle('veiled', !visible);
    tile.classList.toggle('available', !editor && canOpen && !door.opened);
    tile.disabled = !canOpen;
    const caption = visible ? captions[door.slot - 1] : 'Verschlossenes Motiv';
    const date = day == null ? 'Ohne Datum' : `${day}. Dezember`;
    const status = editor ? (door.ready ? 'eingeplant' : 'Entwurf bearbeiten') :
      door.opened ? 'erneut öffnen' : visible ? 'Überraschung öffnen' : canOpen ? 'Rätsel lösen' : 'verschlossen';
    const label = day == null && !editor ? 'Verschlossenes Türchen' : `${date} · ${caption} · ${status}`;
    tile.setAttribute('aria-label', label);
    if (day != null) tile.dataset.day = String(day);
    const art = element('span', undefined, 'ad-art');
    art.setAttribute('aria-hidden', 'true');
    const i = door.slot - 1;
    art.style.backgroundPosition = `${(i % 6) * 20}% ${(91 + Math.floor(i / 6) * 191.5) / (857 - 191.5) * 100}%`;
    tile.append(art);
    if (day != null) tile.append(element('span', String(day), 'ad-day'));
    if (door.opened || (editor && door.ready)) tile.append(element('span', '✓', 'ad-mark'));
    return tile;
  }
  async door(d) {
    const ticket = this.clear();
    this.screen = 'door';
    const back = button('Zur Kalenderübersicht', () => void this.board(), 'text-btn');
    this.root.append(back);
    const editor = this.state.editor;
    const unlocked = d.solved || d.opened;
    try {
      if (!editor && ((d.slot === 9 && d.day === 19) || (d.slot === 16 && d.day === 20))) {
        await this.api.rpc('rq_dezember_dialog',{aktion:'öffnen',daten:{tag:d.day}});
        if(ticket===this.serial) {
          window.dispatchEvent(new CustomEvent('dezember-post',{detail:d.day}));
          location.hash='kundendienst';
        }
        return;
      }
      if (d.slot === 21 && d.day === 18 && !editor) {
        await this.api.rpc('rq_freunde18',{aktion:'öffnen'});
        if(ticket===this.serial)location.hash='freundepost';
        return;
      }
      if (d.slot === 7 && d.day === 17 && !editor) {
        await this.api.rpc('rq_notruf17',{aktion:'öffnen'});
        if(ticket===this.serial)location.hash='notruf';
        return;
      }
      if (d.slot === 17 && d.day === 16 && !editor) {
        await this.api.rpc('rq_spaziergang',{aktion:'öffnen'});
        if(ticket===this.serial)location.hash='spaziergang';
        return;
      }
      if (d.slot === 23 && d.day === 15 && !editor) {
        await this.api.rpc('rq_reise15',{aktion:'öffnen'});
        if(ticket===this.serial)location.hash='reise';
        return;
      }
      if (d.slot === 24 && d.day === 14 && !editor) {
        const haus=await this.api.rpc('rq_back14',{aktion:'oeffnen'});
        if(ticket===this.serial)location.hash=haus.phase>=3?'lebkuchen':'backpost';
        return;
      }
      if (d.slot === 19 && d.day === 13 && !editor) {
        await this.api.rpc('rq_wohn13',{aktion:'oeffnen'});
        if(ticket!==this.serial)return;
        this.heading('Weihnachtsmann GmbH · Wohnungsgesellschaft',this.root).focus();
        const brief=element('article',undefined,'ad-box');
        brief.append(element('h3','Ungeklärter Wohnungswechsel des Mieters Uwe'),
          element('p','Sehr geehrter Herr Haschenz,'),
          element('p','uns wurde gemeldet, dass sich unser Mieter Uwe seit gestern in Ihrer Wohnung in Leipzig aufhält. Bitte teilen Sie uns mit, ob Herr Uwe lediglich zu Gast ist oder dauerhaft bei Ihnen einzieht.'),
          element('p','Im zweiten Fall wäre zu klären, was mit seiner bisherigen Wohnung am Nordpol geschieht. Herr Uwe selbst war für eine Rückfrage unter seiner Meldeadresse nicht anzutreffen.'));
        const link=element('a','Sachverhalt im Kundenservice klären','btn-back');link.href='#wohnpost';
        brief.append(link);this.root.append(brief);return;
      }
      if (d.slot === 1 && d.day === 12) {
        const openRadio = async probe => {
          await this.api.rpc('rq_dimensionsfunk',{aktion:'oeffnen',daten:{probe}});
          if (ticket === this.serial) location.hash = probe ? 'funkprobe' : 'dimensionsfunk';
        };
        if (!editor) { await openRadio(false); return; }
        this.heading('Dimensionsfunk', this.root).focus();
        const test = button('Privaten Probelauf öffnen', async () => {
          test.disabled = true;
          try { await openRadio(true); }
          catch (error) { if (ticket === this.serial) { this.issue(error); test.disabled=false; } }
        });
        const live = element('a','Richards Spielstand ansehen','btn-back');
        live.href='#dimensionsfunk';
        this.root.append(test,live);
        const edit = button('Türchen bearbeiten',async () => {
          try {
            const record = await this.rpc('edit',{slot:d.slot,day:d.day});
            if (ticket===this.serial) { this.root.replaceChildren(back); this.edit(record,ticket); }
          } catch(error) { if(ticket===this.serial)this.issue(error); }
        });
        this.root.append(edit); return;
      }
      if (!editor && d.slot === 10 && d.day === 11) {
        this.heading('Hauptmann Haschenz, melden Sie sich beim Kundenservice', this.root).focus();
        const chat = element('a', 'Zum Kundenservice', 'btn-back');
        chat.href = '#kundendienst';
        if (!d.opened) chat.onclick = event => {
          event.preventDefault();
          chat.remove();
          const card = element('article', undefined, 'ad-box');
          card.append(element('h3','Personalakte · Hauptmann Haschenz'),
            element('p','Letzte dienstliche Unterschrift'),element('strong','In Liebe, dein Uwe'));
          const report = button('Fehlzuordnung melden',async () => {
            report.disabled = true;
            try {
              await this.api.rpc('rq_appell',{aktion:'melden'});
              if (ticket === this.serial) location.hash = 'kundendienst';
            } catch (error) {
              if (ticket === this.serial) { this.issue(error,card); report.disabled=false; }
            }
          });
          card.append(report); this.root.append(card); report.focus();
        };
        this.root.append(chat);
        return;
      }
      if (!editor && d.slot === 15 && d.day === 10) {
        const post = await this.api.rpc('rq_rosenpost', {aktion:'tuer'});
        if (ticket !== this.serial) return;
        this.heading('10. Dezember', this.root).focus();
        this.root.append(element('p', post.bereit ? 'Mal wieder Post von den Elfen!' : '16 Uhr soll es wohl Infos geben?', 'ad-body'));
        if (post.bereit) {
          const link = element('a', 'Kundenservice öffnen', 'btn-back');
          link.href = '#kundendienst';
          this.root.append(link);
        } else if (post.wartezeit > 0) {
          this.waitingDoor = d;
          this.timer = setTimeout(() => { if (ticket === this.serial) void this.door(d); }, post.wartezeit + 30);
        }
        return;
      }
      if (d.slot === 8 && d.day === 9) {
        if (!editor) await this.api.rpc('rq_elf9', {aktion:'oeffnen',daten:{op:crypto.randomUUID()}});
        if (ticket !== this.serial) return;
        this.heading('Sie haben eine neue Nachricht vom Kundendienst!', this.root).focus();
        const link = element('a', 'Nachricht lesen', 'btn-back');
        link.href = '#kundendienst';
        this.root.append(link);
        return;
      }
      if (d.slot === 3 && d.day === 7) {
        const box = element('article', undefined, 'ad-box');
        this.root.append(box);
        await showLegalDoor(box, this.api, editor);
        return;
      }
      const record = await this.rpc(editor ? 'edit' : unlocked ? 'open' : 'challenge', {slot: d.slot, day: d.day});
      if (ticket !== this.serial) return;
      if (editor) { back.remove(); this.edit(record, ticket); return; }
      const box = element('article', undefined, 'ad-box');
      this.root.append(box);
      if (unlocked) {
        if (isDoenerDoor(d)) {
          const body = d.opened ? 'Deine Post zu Türchen 8 liegt in der Rechtsabteilung.' : record.body;
          this.showContent(box, {...record, body, bonus:''}, ticket);
          const link = element('a', 'Nachricht in der Rechtsabteilung lesen', 'btn-back');
          link.href = '#rechtsabteilung';
          box.append(link);
        } else {
          this.showContent(box, record, ticket);
        }
        if (d.slot === 2 && d.day === 6) mountElfPost(box, {api:this.api, signal:this.controller.signal});
        box.querySelector('h2')?.focus();
        if ([1, 2, 3, 4, 5].includes(d.day) && this.onFeatureDoorOpen) {
          const featureUnlocked = await this.onFeatureDoorOpen(d.day);
          if (featureUnlocked && ticket === this.serial) {
            const link = element('a', [null, 'Wunschfilme öffnen', 'Lieferdienst-Kartei öffnen', 'Saubermach Challenge öffnen', 'Süßigkeiten-Weltreise öffnen', 'Kneipenquiz öffnen'][d.day], 'btn-back');
            link.href = [null, '#movies', '#delivery', '#cleaning', '#sweets', '#pubquiz'][d.day];
            box.append(link);
          }
        }
        return;
      }
      if (record.waiting) {
        this.heading(`${d.day}. Dezember`, box).focus();
        box.append(element('p', record.waiting, 'ad-body'));
        this.waitingDoor = d;
        this.timer = setTimeout(() => {
          if (ticket === this.serial) void this.door(d);
        }, Math.max(100, Number(record.retry_after_ms) + 80));
        return;
      }
      this.heading(`Rätsel für den ${d.day}. Dezember`, box).focus();
      if (record.solved) {
        await this.board('Das Bild ist frei. Tippe auf das Türchen für deine Überraschung.', d.day);
      } else if (record.empty) {
        box.append(element('p', 'Kira gestaltet dieses Rätsel noch. Schau später noch einmal vorbei.'));
      } else {
        this.puzzleFlow(box, d.day, record.puzzle,
          guess => this.rpc('guess', {slot: d.slot, day: d.day, guess}),
          () => isDoenerDoor(d) || [3, 4, 5, 6].includes(d.day)
            ? this.door({...d, solved: true})
            : this.board('Richtig! Tippe auf das jetzt sichtbare Motiv für deine Überraschung.', d.day),
          ticket);
      }
    } catch (error) {
      if (ticket === this.serial) this.issue(error);
    }
  }
  puzzleFlow(box, day, question, check, onSolved, ticket) {
    if (![3, 4, 5, 6].includes(day)) {
      this.puzzleForm(box, question, check, onSolved, ticket);
      return;
    }
    const step = element('div');
    const clue = element('p', question, 'ad-body');
    const found = button('Gefunden', () => {
      step.replaceChildren();
      this.puzzleForm(step, ({3:'Na was haben die Elfen denn das gebracht?',4:'Was haben die Elfen diesmal versteckt?',5:'Was haben dir die Elfen heute hinterlassen?',6:'Was steht auf der Packung, die du gefunden hast?'})[day], check, onSolved, ticket);
      step.querySelector('input')?.focus();
    }, 'primary');
    step.append(clue, found);
    box.append(step);
  }
  puzzleForm(box, question, check, onSolved, ticket) {
    const form = element('form', undefined, 'ad-puzzle');
    const guess = field(form, question, 'input', '', 160);
    guess.required = true;
    const send = element('button', 'Lösung prüfen', 'primary');
    send.type = 'submit';
    const feedback = element('p', '', 'status');
    feedback.setAttribute('role', 'status');
    form.append(send, feedback);
    box.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      send.disabled = true;
      try {
        const result = await check(guess.value.trim());
        if (ticket !== this.serial || !form.isConnected) return;
        if (result.solved) await onSolved();
        else feedback.textContent = 'Noch nicht ganz. Versuch es noch einmal.';
      } catch (error) {
        if (ticket === this.serial && form.isConnected) feedback.textContent = error.message;
      } finally {
        send.disabled = false;
      }
    };
  }
  async storage(path, init, ticket) {
    await this.api.refreshSession();
    if (ticket !== this.serial) throw new Error('Ansicht geschlossen.');
    const res = await this.api.fetch(this.api.url+'/storage/v1/'+path,{
      ...init, signal:this.controller.signal, credentials:'omit', cache:'no-store',
      headers:{apikey:this.api.key,Authorization:'Bearer '+this.api.session.access_token,...init.headers}
    });
    if (!res.ok) {
      const info = await res.json().catch(()=>({}));
      throw new Error(info.message || 'Datei konnte nicht übertragen werden.');
    }
    return res;
  }
  async signed(path,ticket) {
    const response = await this.storage('object/sign/'+bucket+'/'+path, {
      method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})
    },ticket);
    const {signedURL} = await response.json();
    if (!signedURL?.startsWith('/object/sign/')) throw new Error('Die Datei hat keinen gültigen Abspiellink.');
    return this.api.url+'/storage/v1'+signedURL;
  }
  showContent(box, data, ticket) {
    const date = data.day == null ? 'Ohne Datum' : `${data.day}. Dezember`;
    box.append(element('p', `${date} · ${data.kind}`, 'eyebrow'));
    this.heading(data.title || captions[data.slot-1],box);
    if (data.body) box.append(element('p',data.body,'ad-body'));
    for (const file of data.media) {
      const fig=element('figure',undefined,'ad-media');
      const tag=file.type.startsWith('image/')?'img':file.type.startsWith('audio/')?'audio':'video';
      const media=element(tag);
      if (tag==='img') media.alt=file.name; else {media.controls=true;media.preload='metadata';media.playsInline=true;}
      fig.append(media,element('figcaption',file.name));box.append(fig);
      if (file.file) {
        const url=URL.createObjectURL(file.file); this.urls.add(url);media.src=url;
      } else {
        this.signed(file.path,ticket).then(url=>{if (ticket===this.serial && fig.isConnected) media.src=url;})
          .catch(error=>{if(ticket===this.serial && fig.isConnected) this.issue(error,fig);});
      }
    }
    if (data.bonus) box.append(element('p', data.bonus, 'ad-body'));
  }
  previewDoor(box, data, ticket) {
    box.replaceChildren();
    box.className = 'ad-preview';
    this.heading('Vorschau für Richard', box);
    if (!data.puzzle.trim() || !data.answer.trim()) {
      box.append(element('p', 'Trage Rätsel und Lösungswort ein, um die Freischaltung auszuprobieren.'));
      return;
    }
    const showPreviewContent = () => {
      content.replaceChildren();
      this.showContent(content, isDoenerDoor(data) ? {...data, bonus:''} : data, ticket);
      if (data.slot === 2 && data.day === 6) mountElfPost(content, {preview:true, signal:this.controller.signal});
    };
    const showTile = solved => {
      tileBox.replaceChildren(this.tile({...data, day: data.day ?? 1, due: true, solved}, false, () => {
        if (solved) {
          showPreviewContent();
        } else {
          content.querySelector('input')?.focus();
        }
      }));
    };
    const tileBox = element('div', undefined, 'ad-preview-tile');
    const content = element('div');
    box.append(tileBox, content);
    showTile(false);
    this.puzzleFlow(content, data.day, data.puzzle, async guess => ({
      solved: data.answer.split('|').some(value => value.trim() && value.trim().toLowerCase() === guess.toLowerCase()),
    }), () => {
      showTile(true);
      if (isDoenerDoor(data) || [3, 4, 5, 6].includes(data.day)) {
        showPreviewContent();
      } else {
        content.replaceChildren(element('p', 'Richtig! Tippe jetzt auf das sichtbare Motiv.'));
      }
    }, ticket);
  }
  edit(record,ticket) {
    const box=element('section',undefined,'ad-box'); this.root.append(box);
    this.heading('Kiras Werkzeugkasten',box).focus();
    if (record.slot === 2 && record.day === 6) mountElfPost(box, {api:this.api, editor:true, signal:this.controller.signal});
    const form=element('form'), fields=element('fieldset');form.append(fields);box.append(form);
    const day = field(fields, 'Dezembertag', 'select');
    const byDay = new Map(this.state.doors.filter(d => d.day != null).map(d => [d.day, d]));
    day.append(new Option('Noch kein Datum', ''));
    for (const value of decemberDays) {
      const assigned = byDay.get(value);
      const label = assigned && assigned.slot !== record.slot ? ` · ${captions[assigned.slot-1]}` : '';
      const option = new Option(`${value}. Dezember${label}`, String(value));
      option.disabled = Boolean(label && (assigned.opened || record.day == null));
      day.append(option);
    }
    day.value = record.day == null ? '' : String(record.day);
    day.disabled = Boolean(record.opened_at);
    const dateHint = element('p', '', 'field-hint');
    fields.append(dateHint);
    const selectedDay = () => day.value ? Number(day.value) : null;
    const showDay = () => {
      const value = selectedDay();
      const other = byDay.get(value);
      if (value == null) dateHint.textContent = 'Du kannst dieses Motiv ohne Datum als Entwurf speichern.';
      else if (other && other.slot !== record.slot) {
        dateHint.textContent = `Beim Speichern wechselt „${captions[other.slot-1]}“ auf den ${record.day}. Dezember.`;
      } else dateHint.textContent = `Motiv: ${captions[record.slot-1]}`;
    };
    day.onchange = showDay;
    showDay();
    const kind=field(fields,'Art der Überraschung','select');for(const k of kinds)kind.append(new Option(k,k));kind.value=record.kind;
    const title=field(fields,'Titel','input',record.title,120);
    const body=field(fields,'Dein Text für Richard','textarea',record.body,5000);body.rows=4;
    const puzzleFields=element('div',undefined,'ad-puzzle');fields.append(puzzleFields);
    const puzzle=field(puzzleFields,'Rätselfrage','input',record.puzzle,500);
    const answer=field(puzzleFields,'Lösungswort','input',record.answer,160);
    puzzleFields.append(element('p', 'Mehrere gültige Antworten trennst du mit |.', 'field-hint'));
    const bonus=field(fields,'Zusätzlicher Text in der Überraschung','textarea',record.bonus,1000);
    const upload=field(fields,'Bilder, Videos oder Audio hinzufügen','input');upload.type='file';upload.multiple=true;
    upload.accept=Object.keys(formats).map(s=>'.'+s).join(',');
    fields.append(element('p','Bis zu zwölf Dateien pro Türchen, jeweils bis 50 MB. Du kannst Text und Medien kombinieren.','field-hint'));
    const stagedPaths=new Set(), files=[...record.media], fileList=element('div');fields.append(fileList);
    const actions=element('div',undefined,'ad-actions'), feedback=element('p','','status'), preview=element('div');
    feedback.setAttribute('role','status');
    const refreshFiles=()=>{fileList.replaceChildren();for(const f of files){
      const row=element('div',undefined,'ad-file');
      row.append(element('span',f.name),button('Entfernen',()=>{files.splice(files.indexOf(f),1);refreshFiles();dirty=true;},'text-btn'));fileList.append(row);
    }};
    refreshFiles();
    let dirty=false, busy=false, lastSave=null;
    form.addEventListener('input',()=>{dirty=true;});
    upload.onchange=()=>{
      feedback.textContent='';
      const chosen=Array.from(upload.files);upload.value='';
      if(chosen.length+files.length>12){feedback.textContent='Bitte höchstens zwölf Dateien auswählen.';return;}
      const additions=[];
      for(const file of chosen){
        const ext=file.name.split('.').at(-1)?.toLowerCase();
        let type=formats[ext];if(ext==='webm' && file.type.startsWith('audio/'))type='audio/webm';
        if(!type || !file.size || file.size>52428800){feedback.textContent=`„${file.name}“: Format nicht unterstützt, Datei leer oder größer als 50 MB.`;return;}
        additions.push({path:record.slot+'/'+crypto.randomUUID()+'.'+ext,name:file.name.slice(0,200),type,file});
      }
      files.push(...additions);dirty=true;refreshFiles();
    };
    const data=ready=>({slot:record.slot,rev:record.rev,day:selectedDay(),target:byDay.get(selectedDay())?.slot ?? null,
      kind:kind.value,title:title.value,body:body.value,media:files,puzzle:puzzle.value,answer:answer.value,bonus:bonus.value,ready});
    const showPreview=button('Vorschau für Richard',()=>{
      this.previewDoor(preview, data(false), ticket);
      preview.scrollIntoView({block:'start'});
    });
    const save=async ready=>{
      if(busy) return;
      const payload=data(ready);
      if (ready && payload.day == null) {
        feedback.textContent = 'Wähle zuerst einen Dezembertag.';
        day.focus();
        return;
      }
      if (ready && (!payload.puzzle.trim() || !payload.answer.split('|').some(value => value.trim()))) {
        feedback.textContent = 'Für das Rätsel fehlen Frage oder Lösungswort.';
        return;
      }
      if (ready && !payload.body.trim() && !files.length && !payload.bonus.trim()) {
        feedback.textContent = 'Füge einen Text oder eine Datei für die Überraschung hinzu.';
        return;
      }
      busy=true;fields.disabled=true;back.disabled=true;
      try {
        for(const [i,f] of files.entries()) {
          if(!f.file || f.uploaded)continue;
          feedback.textContent=`Datei ${i+1} von ${files.length} wird hochgeladen …`;
          try {
            await this.storage('object/'+bucket+'/'+f.path,{method:'POST',headers:{'Content-Type':f.type,'Cache-Control':'max-age=0'},body:f.file},ticket);
          } catch(error) {
            // Bei verlorener Bestätigung belegt ein signierbares Objekt unter derselben UUID den Upload.
            try {await this.signed(f.path,ticket);} catch {throw error;}
          }
          f.uploaded=true;stagedPaths.add(f.path);
        }
        payload.media=files.map(({path,name,type})=>({path,name,type}));
        feedback.textContent='Türchen wird gespeichert …';if(ticket!==this.serial)return;
        const fingerprint=JSON.stringify(payload);
        if (lastSave?.fingerprint!==fingerprint) lastSave={fingerprint,id:crypto.randomUUID()};
        payload.operation=lastSave.id;
        await this.rpc('save',payload);
        const candidates=new Set([...record.media.map(f=>f.path),...stagedPaths]);
        const removed=[...candidates].filter(path=>!files.some(f=>f.path===path));
        if(removed.length && ticket===this.serial) await this.removeFiles(removed,ticket).catch(()=>{});
        if(ticket===this.serial) await this.board(ready?`Türchen für den ${payload.day}. Dezember eingeplant.`:'Entwurf gespeichert.');
      } catch(error) {if(ticket===this.serial)feedback.textContent=error.message;}
      finally {busy=false;fields.disabled=false;back.disabled=false;}
    };
    const back=button('Zur Kalenderübersicht',async()=>{
      if(dirty && !confirm('Ungespeicherte Änderungen verwerfen?'))return;
      const staged=[...stagedPaths];
      if(staged.length) await this.removeFiles(staged,ticket).catch(()=>{});
      if(ticket===this.serial)void this.board();
    },'text-btn');
    box.before(back);
    fields.append(actions);actions.append(showPreview);
    if(!record.opened_at)actions.append(button('Als Entwurf speichern',()=>void save(false)));
    actions.append(button(record.opened_at?'Änderungen speichern':'Für den Tag einplanen',()=>void save(true),'primary'));
    form.onsubmit=e=>e.preventDefault();box.append(feedback,preview);
  }
  removeFiles(paths,ticket) {
    return this.storage('object/'+bucket,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})},ticket);
  }
}

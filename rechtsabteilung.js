const title = 'Rechtsabteilung Weihnachtsmann GmbH';
const answers = {
  direkt: 'Passiert, was stellen Sie sich vor wie wir mit dem Schadensersatz verfahren?',
  rueckgabe: 'Schon OK... Ist ja fast das gleiche...',
  behalten: 'Welch eine Frechheit! Den behalte ich, wir sollten lieber über Schadensersatz sprechen!',
  rechnung: 'Mein Matcha? :( oh wie schade...',
  widerspruch: 'WAS! wie frech, mir steht Schadensersatz zu!',
  melden: 'Das kann doch gerade nicht euer ernst sein.. :(',
  meldung: 'Das melde ich dem Weihnachtsmann persönlich.'
};
const steps = {
  start: ['', ['rueckgabe','direkt']],
  rueckgabe: ['Wow danke, wie lieb! Wenn wir gleich gewusst hätten wie lieb du bist .. naja dann gib uns bitte auch den Matcha zurück', ['behalten','rechnung']],
  rechnung: ['Sehr gut und wir hätten gerne noch Schadensersatz. In Höhe von ... Hmm.. 100 Euro!', ['widerspruch','melden']],
  melden: ['Was ist denn nur mit den Elfen los? Da sollte lieber etwas unternommen werden...', ['meldung']]
};
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function letterParagraphs(record) {
  let body = record.brief;
  let notes = record.randnotizen;
  if (!Array.isArray(notes)) {
    // Older databases returned the typesetting instructions inside the letter.
    const parts = body.split(/\s*(?:Handschriftlich darunter|Darunter in anderer Schrift)\s*:\s*/i);
    body = parts.shift();
    notes = parts.map(text => text.trim().replace(/^„|“$/g, ''));
  }
  return [
    node('p', body),
    ...notes.map((text, index) => node('p', text, index === 0 ? 'legal-ink' : 'legal-pencil'))
  ];
}
function showChat(panel, record, editor) {
  const log = node('div', '', 'elf-log');
  log.setAttribute('role', 'log');
  const history = record.offen ? [
    ['Richard', answers[record.stand], !editor],
    [title, record.bescheid, editor]
  ] : [];
  if (record.brief) history.push([title, record.brief, editor, true]);
  if (record.antwort) history.push(['Richard', record.antwort, !editor], [title, record.schluss, editor]);
  for (const [sender, message, own, letter] of history) {
    const bubble = node('div', '', own ? 'elf-bubble elf-own' : 'elf-bubble');
    bubble.append(node('strong', sender));
    if (letter) bubble.append(...letterParagraphs(record));
    else bubble.append(node('p', message));
    log.append(bubble);
  }
  panel.replaceChildren(log);
}

export async function showLegalDoor(panel, api, preview) {
  const record = await api.rpc('rq_matcha_akte');
  if (!panel.isConnected) return;
  if (!record.stand) throw new Error('Das Türchen ist noch geschlossen.');
  if (preview) panel.append(node('h2','Vorschau für Richard','ad-title'));
  const content = node('div');
  panel.append(content);
  function draw(state) {
    if (state.offen) {
      if (preview) showChat(content, state, false);
      else location.hash = 'rechtsabteilung';
      return;
    }
    const [prompt, options] = steps[state.stand];
    const choices = node('div','','elf-choices');
    const status = node('p','','status');
    status.setAttribute('role','status');
    const question = node('p', prompt || record.gruss, 'ad-body');
    question.tabIndex = -1;
    content.replaceChildren(question, choices, status);
    question.focus({preventScroll:true});
    for (const key of options) {
      const button = node('button', answers[key], 'secondary');
      button.type = 'button';
      choices.append(button);
      button.onclick = async () => {
        for (const item of choices.children) item.disabled = true;
        try {
          const next = preview ? {...record, stand:key, offen:!Object.hasOwn(steps,key)}
            : await api.rpc('rq_matcha_akte', {wahl:key});
          if (content.isConnected) draw(next);
        } catch (error) {
          status.textContent = error.message;
          for (const item of choices.children) item.disabled = false;
        }
      };
    }
  }
  draw(preview ? {...record, stand:'start', offen:false} : record);
}

export class LegalOffice {
  constructor(api) {
    this.api = api;
    this.serial = 0;
    this.tile = document.getElementById('legalTile');
    this.panel = document.getElementById('legalChat');
  }
  reset() {
    this.serial++;
    this.tile.hidden = true;
    this.panel.replaceChildren();
    this.record = null;
    this.owner = null;
    this.draft = '';
    this.active = false;
  }
  async route(name, user) {
    if (!user) return;
    if (user.id !== this.owner) { this.reset(); this.owner = user.id; }
    const serial = ++this.serial;
    const inChat = name === 'rechtsabteilung';
    if (!inChat) this.active = false;
    if (!inChat && name !== 'menu') return;
    try {
      const record = await this.api.rpc('rq_rechtspost');
      if (serial !== this.serial) return;
      this.tile.hidden = !(record.offen || record.brief || record.uebergabe);
      if (!inChat) return;
      if (this.tile.hidden) {
        this.active = false;
        this.panel.textContent = 'Öffne zuerst Türchen 7 oder löse das Rätsel hinter der 8.';
        return;
      }
      if (!this.active || this.record !== JSON.stringify(record)) this.render(record, user);
    } catch (error) {
      if (serial === this.serial && inChat && !this.active) {
        const retry = node('button','Erneut laden','secondary');
        retry.onclick = () => this.route(name,user);
        this.panel.replaceChildren(node('p',error.message,'status'),retry);
      }
    }
  }
  render(record, user) {
    this.record = JSON.stringify(record);
    this.active = true;
    const editor = user.person === 'kira';
    showChat(this.panel, record, editor);
    if (!record.brief || record.antwort || editor || record.uebergabe) return;
    const form = node('form', '', 'elf-compose');
    const input = node('textarea');
    input.setAttribute('aria-label', 'Deine Antwort an die Rechtsabteilung');
    input.placeholder = 'Deine Antwort an die Rechtsabteilung …';
    input.maxLength = 4000;
    input.rows = 3;
    input.required = true;
    input.value = this.draft;
    input.oninput = () => { this.draft = input.value; };
    const send = node('button', 'Antwort senden', 'primary');
    send.type = 'submit';
    const status = node('p', '', 'status');
    status.setAttribute('role','status');
    form.append(input, send, status);
    this.panel.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (send.disabled || !input.value.trim()) { input.focus(); return; }
      send.disabled = true;
      input.readOnly = true;
      try {
        const next = await this.api.rpc('rq_rechtspost', {antwort:input.value.trim()});
        if (this.owner !== user.id) return;
        this.draft = '';
        if (this.active && form.isConnected) {
          this.serial++;
          this.render(next, user);
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        input.readOnly = false;
        send.disabled = false;
      }
    };
  }
}

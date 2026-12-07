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
function showChat(panel, record, editor) {
  const log = node('div', '', 'elf-log');
  log.setAttribute('role', 'log');
  for (const [sender, message, own] of [
    ['Richard', answers[record.stand], !editor],
    [title, record.bescheid, editor]
  ]) {
    const bubble = node('div', '', own ? 'elf-bubble elf-own' : 'elf-bubble');
    bubble.append(node('strong', sender), node('p', message));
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
  }
  async route(name, user) {
    if (!user) return;
    if (user.id !== this.owner) { this.reset(); this.owner = user.id; }
    const serial = ++this.serial;
    const inChat = name === 'rechtsabteilung';
    if (!inChat && name !== 'menu') return;
    try {
      const record = this.record || await this.api.rpc('rq_matcha_akte');
      if (serial !== this.serial) return;
      this.tile.hidden = !record.offen;
      if (record.offen) {
        this.record = record;
        if (inChat) showChat(this.panel, record, user.person === 'kira');
      } else if (inChat) this.panel.textContent = 'Öffne zuerst Türchen 7 und wende dich an die Rechtsabteilung.';
    } catch (error) {
      if (serial === this.serial && inChat) {
        const retry = node('button','Erneut laden','secondary');
        retry.onclick = () => this.route(name,user);
        this.panel.replaceChildren(node('p',error.message,'status'),retry);
      }
    }
  }
}

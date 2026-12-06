const options = {
  behalten: ['Ich behalte das Beweismittel 🍵', 'Vermerkt. Das Beweismittel darf mit Milch aufgeschäumt werden.'],
  pruefen: ['Kaffee auffällig grün. Bitte prüfen.', 'Reklamation Nr. 006 eingegangen. Die zuständige Elfe prüft, ob sich in der Rösterei noch etwas auftreiben lässt.']
};

function make(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

export function mountElfPost(parent, {api, editor = false, preview = false, signal}) {
  const panel = make('section', '', 'elf-post');
  const heading = make('h3', 'Post aus der Wichtelküche');
  panel.append(heading);
  const choices = make('div', '', 'elf-choices');
  const messages = make('div', '', 'elf-log');
  messages.setAttribute('role', 'log');
  messages.setAttribute('aria-label', 'Chatverlauf');
  const notice = make('p', '', 'status');
  notice.setAttribute('role', 'status');
  const compose = make('form', '', 'elf-compose');
  const input = make('textarea');
  input.setAttribute('aria-label', 'Antwort der Wichtelküche');
  input.placeholder = 'Deine Antwort als Wichtelküche …';
  input.maxLength = 2000;
  input.rows = 2;
  const send = make('button', 'Antwort senden', 'primary');
  send.type = 'submit';
  compose.append(input, send);
  compose.hidden = true;
  panel.append(choices, messages, compose, notice);
  parent.append(panel);
  let writing = false, reading = false, revision = 0, previous = '', pending;
  const live = () => !signal.aborted && panel.isConnected;

  function bubble(name, text, time, outgoing) {
    const item = make('div', '', outgoing ? 'elf-bubble elf-own' : 'elf-bubble');
    const at = new Date(time);
    const stamp = make('time', at.toLocaleString('de-DE', {day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}));
    stamp.dateTime = time;
    item.append(make('strong', name), make('p', text), stamp);
    return item;
  }
  function render(rows) {
    const key = JSON.stringify(rows);
    if (key === previous) return;
    previous = key;
    choices.replaceChildren();
    messages.replaceChildren();
    compose.hidden = !editor || !rows.length;
    if (!rows.length) {
      if (editor) {
        choices.append(make('p', 'Sobald Richard seine Nachricht auswählt, kannst du hier antworten.'));
      } else {
        for (const [value, [label]] of Object.entries(options)) {
          const pick = make('button', label, 'secondary');
          pick.type = 'button';
          pick.onclick = () => write('wahl', value);
          choices.append(pick);
        }
      }
      return;
    }
    for (const row of rows) {
      if (row.art === 'wahl') {
        const [label, receipt] = options[row.inhalt];
        messages.append(bubble('Richard', label, row.zeit, !editor), bubble('Automatische Elfenpost', receipt, row.zeit, editor));
      } else messages.append(bubble('Wichtelküche', row.inhalt, row.zeit, editor));
    }
  }
  async function read() {
    if (!live() || document.hidden || writing || reading) return;
    reading = true;
    const started = revision;
    try {
      const rows = await api.rpc('rq_elfenpost');
      if (live() && revision === started) {
        render(rows);
        if (!pending) notice.textContent = '';
      }
    } catch (e) {
      if (live() && revision === started) notice.textContent = e.message;
    } finally { reading = false; }
  }
  async function write(aktion, nachricht) {
    if (!live() || writing || !nachricht) return;
    if (preview) {
      render([{art:'wahl', inhalt:nachricht, zeit:new Date().toISOString()}]);
      return;
    }
    if (pending?.nachricht !== nachricht || pending?.aktion !== aktion)
      pending = {aktion, nachricht, vorgang:crypto.randomUUID()};
    writing = true;
    revision++;
    const controls = Array.from(panel.querySelectorAll('button,textarea'));
    controls.forEach(c => c.disabled = true);
    notice.textContent = 'Wird gesendet …';
    try {
      const rows = await api.rpc('rq_elfenpost', pending);
      if (!live()) return;
      render(rows);
      if (aktion === 'antwort') input.value = '';
      pending = null;
      notice.textContent = '';
    } catch (e) {
      if (live()) notice.textContent = e.message;
    } finally {
      writing = false;
      controls.forEach(c => c.disabled = false);
    }
  }
  compose.onsubmit = event => {
    event.preventDefault();
    const value = input.value.trim();
    if (value) void write('antwort', value);
    else input.focus();
  };
  if (preview) { render([]); return; }
  notice.textContent = 'Elfenpost wird geladen …';
  void read();
  const timer = setInterval(read, 5000);
  signal.addEventListener('abort', () => clearInterval(timer), {once:true});
  document.addEventListener('visibilitychange', read, {signal});
  window.addEventListener('online', read, {signal});
}

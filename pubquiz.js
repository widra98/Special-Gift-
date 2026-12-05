const node = (tag, text = '', className = '') => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};

export class PubQuiz {
  constructor(api, onFinish) {
    this.api = api;
    this.onFinish = onFinish;
    this.panel = document.getElementById('pubquizPanel');
    this.status = document.getElementById('pubquizStatus');
    this.active = false;
    this.serial = 0;
    this.revision = 0;
    this.busy = false;
    this.polling = false;
    this.last = null;
    this.finished = null;
    this.timer = setInterval(() => {
      if (this.active && !document.hidden) void this.poll();
    }, 2500);
  }
  reset() {
    this.serial++;
    this.revision++;
    this.active = this.busy = this.polling = false;
    this.last = this.finished = null;
    this.panel.replaceChildren();
    this.message('');
  }
  route(view, snapshot) {
    const unlocked = snapshot?.pubquiz_unlocked === true;
    document.getElementById('pubquizTile').hidden = !unlocked;
    document.getElementById('pubquizLocked').hidden = unlocked;
    this.panel.hidden = !unlocked;
    this.partner = snapshot?.partner?.name || 'Dein Gegenüber';
    const next = unlocked && view === 'pubquiz';
    if (this.active !== next) {
      this.active = next;
      this.serial++;
      this.busy = this.polling = false;
      if (next) {
        this.last = null;
        this.panel.replaceChildren(node('p', 'Kneipenquiz wird geladen …', 'muted'));
        this.message('');
        void this.poll();
      }
    }
  }
  message(text, error = false) {
    this.status.textContent = text;
    this.status.hidden = !text;
    this.status.className = error ? 'status error' : 'status';
  }
  async poll() {
    if (!this.active || this.busy || this.polling) return;
    const serial = this.serial, revision = this.revision;
    this.polling = true;
    try {
      const data = await this.api.rpc('rq_pubquiz');
      if (serial !== this.serial || revision !== this.revision || this.busy) return;
      this.accept(data);
      this.message('');
    } catch (error) {
      if (serial === this.serial && revision === this.revision) this.message(error.message, true);
    } finally {
      if (serial === this.serial) this.polling = false;
    }
  }
  async action(action, extra = {}) {
    if (!this.active || this.busy) return;
    const serial = this.serial;
    this.busy = true;
    this.revision++;
    for (const button of this.panel.querySelectorAll('button')) button.disabled = true;
    this.message('Wird gespeichert …');
    try {
      const data = await this.api.rpc('rq_pubquiz', {p_action: action, ...extra});
      if (serial !== this.serial) return;
      this.accept(data, true);
      this.message('');
    } catch (error) {
      if (serial === this.serial) this.message(error.message, true);
    } finally {
      if (serial === this.serial) {
        this.busy = false;
        for (const button of this.panel.querySelectorAll('button')) button.disabled = false;
      }
    }
  }
  accept(data, force = false) {
    if (force || JSON.stringify(this.last) !== JSON.stringify(data)) {
      this.last = data;
      this.render(data);
    }
    if (data.last_result && this.finished !== data.last_result.round) {
      this.finished = data.last_result.round;
      Promise.resolve(this.onFinish()).catch(() => {});
    }
  }
  button(text, handler, style = 'primary') {
    const b = node('button', text, style);
    b.type = 'button';
    b.onclick = handler;
    return b;
  }
  progress(label, count, max = 10) {
    const wrap = node('div', '', 'pq-progress');
    const line = node('div', '', 'pq-progress-label');
    line.append(node('span', label), node('strong', count + '/' + max));
    const bar = node('progress');
    bar.max = max; bar.value = count;
    bar.setAttribute('aria-label', label);
    wrap.append(line, bar);
    return wrap;
  }
  summary(result) {
    const wrap = node('div', '', 'pq-result');
    wrap.append(node('p', result.winner === 'tie' ? 'Unentschieden! 🤝' : result.winner === 'me' ? 'Gewonnen! 🏆' : this.partner + ' gewinnt! 🏆', 'pq-headline'));
    const scores = node('div', '', 'pq-scores');
    for (const [name, score] of [['Du', result.my_score], [this.partner, result.other_score]]) {
      const card = node('div', '', 'pq-score');
      card.append(node('strong', score + '/10'), node('span', name));
      scores.append(card);
    }
    wrap.append(scores, node('p', result.winner === 'tie' ? 'Bei Gleichstand gibt es keinen Prämienpunkt.' :
      result.winner === 'me' ? '+1 Prämienpunkt für dich!' : '+1 Prämienpunkt für ' + this.partner + '.', 'pq-prize'));
    return wrap;
  }
  render(data) {
    const card = node('article', '', 'panel pq-card');
    if (data.status === 'idle' || data.status === 'waiting') {
      card.append(node('div', '🍻', 'pq-emoji'), node('h2', 'Bereit für das Duell?'));
      card.append(node('p', 'Setzt euch gegenüber. Sobald ihr beide auf Start gedrückt habt, geht es los.', 'muted'));
      const ready = node('div', '', 'pq-ready');
      ready.append(node('span', (data.ready_me ? '✓ ' : '○ ') + 'Du', data.ready_me ? 'pq-is-ready' : ''),
        node('span', (data.ready_other ? '✓ ' : '○ ') + this.partner, data.ready_other ? 'pq-is-ready' : ''));
      card.append(ready);
      if (data.ready_me) {
        card.append(node('p', 'Wir warten auf ' + this.partner + ' …', 'muted'),
          this.button('Bereitschaft zurückziehen', () => this.action('cancel', {p_round:data.round}), 'text-btn'));
      } else card.append(this.button('Start', () => this.action('start')));
      if (data.last_result) {
        const previous = node('details');
        previous.append(node('summary', 'Letzte Runde'), this.summary(data.last_result));
        card.append(previous);
      }
    } else if (data.status === 'playing') {
      card.append(this.progress('Deine Antworten', data.my_answered),
        this.progress(this.partner, data.other_answered));
      if (!data.question) {
        card.append(node('div', '⏳', 'pq-emoji'), node('h2', 'Du bist fertig!'),
          node('p', 'Sobald ' + this.partner + ' alle zehn Fragen beantwortet hat, erscheint das Ergebnis.', 'muted'));
      } else {
        const q = data.question;
        card.append(node('p', 'Frage ' + q.position + ' von 10', 'pq-kicker'), node('h2', q.question, 'pq-question'));
        const answers = node('div', '', 'pq-answers');
        q.options.forEach((option, index) => {
          const b = this.button('', () => this.action('answer', {p_round:data.round,p_position:q.position,p_choice:index}), 'pq-option');
          b.append(node('span', 'ABCD'[index], 'pq-letter'), node('span', option));
          answers.append(b);
        });
        card.append(answers, node('p', 'Eine Antwort pro Frage. Die Auflösung seht ihr am Ende.', 'muted'));
      }
    } else if (data.status === 'finished') {
      card.append(this.summary(data.last_result), this.button('Neue Runde · Start', () => this.action('start')));
      const details = node('details');
      details.append(node('summary', 'Auflösung aller 10 Fragen'));
      for (const result of data.results || []) {
        const item = node('div', '', 'pq-review');
        item.append(node('strong', result.position + '. ' + result.question),
          node('p', '✓ Richtig: ' + result.options[result.correct], 'pq-correct'),
          node('p', 'Du: ' + result.options[result.mine] + (result.mine === result.correct ? ' ✓' : ' ✗'), 'muted'),
          node('p', this.partner + ': ' + result.options[result.other] + (result.other === result.correct ? ' ✓' : ' ✗'), 'muted'));
        details.append(item);
      }
      card.append(details);
    }
    this.panel.replaceChildren(card);
  }
}

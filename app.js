import { DezemberPost } from './dezemberpost.js?v=20261220';
import { ElfenGang } from './elfengang.js?v=20261220';
import { Freundeskreis } from './freundeskreis.js?v=20261218gang';
import { Notruf } from './notruf17.js?v=20261217';
import { Spaziergang } from './spaziergang.js?v=20261216';
import { Reisebuero } from './reise15.js?v=20261216entscheidung';
import { Backstube } from './backstube.js?v=20261214';
import { Wohnung } from './wohnung.js?v=20261213';
import { Dimensionsfunk } from './dimensionsfunk.js?v=20261212d';
import { FotoDuell } from './fotoduell.js?v=20261211';
import { ElfDesk } from './elfenschule.js?v=20261220';
import { LegalOffice } from './rechtsabteilung.js?v=20261209-schule';
import {countryCodes, countryName, countryFlag, drawSweetsMap} from './sweets-map.js?v=20261204';
import { PubQuiz } from './pubquiz.js?v=20261205';
import { AdventCalendar } from './advent.js?v=20261220';
import { Features } from './features.js?v=20261017-albums';
import { MoodsPanel } from './moods.js?v=20261016-moods';
import { TogetherPanel } from './together.js?v=20261016-together';
import { config } from './config.js';
import { QuizApi } from './api.js?v=20261006';
import { AnswerSubmission, validateQuestion } from './quiz-state.js?v=20261006';
import { NotesPanel } from './notes.js?v=20261006';
import { BirthdayVideos } from './birthday-videos.js?v=20261017-v3';
const api = new QuizApi(config);new BirthdayVideos(api);
//const notes = new NotesPanel(api, config.supabaseUrl);
const notes = new NotesPanel(api, config.supabaseUrl);
const dezember=new DezemberPost(api);
const gang=new ElfenGang(api);
const freunde=new Freundeskreis(api);
const notruf=new Notruf(api);
const gehen=new Spaziergang(api,()=>refresh());
const reise=new Reisebuero(api);
const backstube=new Backstube(api);
const wohnung = new Wohnung(api);
const funk = new Dimensionsfunk(api);
const duell = new FotoDuell(api, () => refresh().catch(displayError));
const elfDesk = new ElfDesk(api, () => refresh().catch(displayError));
const legal = new LegalOffice(api);
const advent = new AdventCalendar(api, async day => {
  await refresh();
  return [null, state?.wish_movies_unlocked, state?.delivery_reviews_unlocked, state?.cleaning_unlocked, state?.sweets_unlocked, state?.pubquiz_unlocked][day] === true;
});
const pubquiz = new PubQuiz(api, async () => {
  if (refreshing) await refreshing.catch(displayError);
  if (state) await refresh().catch(displayError);
});
const features = new Features(api, config.supabaseUrl, () => refresh().catch(displayError));
const moods = new MoodsPanel(api, config.supabaseUrl, displayError);
const together = new TogetherPanel(api, config.supabaseUrl, displayError);
const $ = id => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const views = ['menu', 'quiz', 'create', 'notes', 'wishes', 'mystery', 'gallery', 'rewards', 'match', 'moods', 'journal', 'mantra', 'care', 'advent', 'movies', 'delivery', 'cleaning', 'sweets', 'pubquiz', 'rechtsabteilung', 'kundendienst', 'elfenweiterbildung','fotoduell','dimensionsfunk','funkprobe','wohnpost','wohnprojekte','backpost','lebkuchen','reise','spaziergang','notruf','freundepost','freundeskreis','paarzeit','geschenkepruefung'];
let rewards = [];
let state = null;
let answer = null;
let shownQuestion = null;
let epoch = 0;
let refreshing = null;
let draft = null;
let creating = false;
let redeeming = false;
let pendingReward = null;
let restoredFor = null;
let loadingMovies = false;
let loadingDelivery = false;
let loadingCleaning = false;
let loadingSweets = false;
let sweetsReviews = [];

function status(id, text = '', kind = '') {
  const node = $(id);
  node.textContent = text;
  node.className = `status ${kind}`;
  node.hidden = !text;
}
function storageGet(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } }
function storageSet(key, value) { try { if (value) sessionStorage.setItem(key, JSON.stringify(value)); else sessionStorage.removeItem(key); } catch { /* Wiederholung im aktuellen Tab bleibt möglich. */ } }
function outboxKey(type) { return `rq-outbox:${config.supabaseUrl}:${state.me.id}:${type}`; }
function dateLabel(value) { return new Date(value).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); }
function currentView() { const name = location.hash.slice(1); return views.includes(name) ? name : 'menu'; }
function showRoute(scroll = false) {
  for (const name of views) $(`view-${name}`).hidden = name !== currentView();
  if(state)moods.route(currentView());
  if(state)together.route(currentView());
  if(state)advent.route(currentView(), state.me);
  const moviesUnlocked = state?.wish_movies_unlocked === true;
  $('wishMoviesTile').hidden = !moviesUnlocked;
  $('wishMoviesLocked').hidden = moviesUnlocked;
  $('wishMovieForm').hidden = !moviesUnlocked;
  $('wishMoviesList').hidden = !moviesUnlocked;
  if (moviesUnlocked && currentView() === 'movies') void loadWishMovies();
  const deliveryUnlocked = state?.delivery_reviews_unlocked === true;
  $('deliveryReviewsTile').hidden = !deliveryUnlocked;
  $('deliveryLocked').hidden = deliveryUnlocked;
  $('deliveryForm').hidden = !deliveryUnlocked;
  $('deliveryRanking').hidden = !deliveryUnlocked;
  if (deliveryUnlocked && currentView() === 'delivery') void loadDeliveryReviews();
  const cleaningUnlocked = state?.cleaning_unlocked === true;
  $('cleaningTile').hidden = !cleaningUnlocked;
  $('cleaningLocked').hidden = cleaningUnlocked;
  $('cleaningForm').hidden = !cleaningUnlocked;
  $('cleaningContent').hidden = !cleaningUnlocked;
  $('cleaningPartner').textContent = state?.partner?.name ?? 'dein Gegenüber';
  if (cleaningUnlocked && currentView() === 'cleaning') void loadCleaning();
  const sweetsUnlocked = state?.sweets_unlocked === true;
  $('sweetsTile').hidden = !sweetsUnlocked;
  $('sweetsLocked').hidden = sweetsUnlocked;
  $('sweetsForm').hidden = !sweetsUnlocked;
  $('sweetsMapPanel').hidden = !sweetsUnlocked;
  $('sweetsRanking').hidden = !sweetsUnlocked;
  if (sweetsUnlocked && currentView() === 'sweets') void loadSweets();
  pubquiz.route(currentView(), state);
  void legal.route(currentView(), state?.me);
  freunde.route(currentView(),state?.me);
  notruf.route(currentView(),state?.me);
  gehen.route(currentView(),state?.me);
  reise.route(currentView(),state?.me);
  backstube.route(currentView(),state?.me);
  wohnung.route(currentView(),state?.me);
  funk.route(currentView(),state?.me);
  duell.route(currentView(),state?.me);
  void elfDesk.route(currentView(), state?.me);
  gang.route(currentView(),state);
  dezember.route(currentView(),state?.me);
  if (scroll) window.scrollTo(0, 0);
}
function showLogin() {
  dezember.route(null,null);
  gang.route(null,null);
  freunde.route(null,null);
  notruf.route(null,null);
  gehen.route(null,null);
  reise.route(null,null);
  backstube.route(null,null);
  wohnung.route(null,null);
  funk.route(null,null);
  duell.route(null,null);
  elfDesk.reset(); legal.reset(); advent.reset(); pubquiz.reset(); notes.reset(); features.reset(); moods.reset(); together.reset();
  state = null; answer = null; shownQuestion = null; draft = null; pendingReward = null; restoredFor = null;
  creating = false; redeeming = false; loadingMovies = false;
  $('wishMovieForm').reset(); $('wishMovieSubmit').disabled = false;
  $('wishMoviesTile').hidden = true; status('wishMoviesStatus');
  loadingDelivery = false;
  $('deliveryForm').reset();
  $('deliverySubmit').disabled = false;
  $('deliveryReviewsTile').hidden = true;
  $('deliveryList').replaceChildren();
  $('deliveryNames').replaceChildren();
  status('deliveryStatus');
  loadingCleaning = false;
  $('cleaningForm').reset();
  $('cleaningFields').disabled = false;
  $('cleaningSubmit').disabled = false;
  $('cleaningTile').hidden = true;
  for (const id of ['cleaningAssigned', 'cleaningCreated', 'cleaningFinished']) $(id).replaceChildren();
  status('cleaningStatus');
  loadingSweets = false;
  sweetsReviews = [];
  $('sweetsForm').reset();
  $('sweetsSubmit').disabled = false;
  $('sweetsTile').hidden = true;
  $('pubquizTile').hidden = true;
  $('sweetsList').replaceChildren();
  $('sweetsNames').replaceChildren();
  $('sweetsCountryCount').textContent = '';
  drawSweetsMap($('sweetsMap'), new Set());
  status('sweetsStatus');
  $('authenticated').hidden = true;
  $('pointsBadge').hidden = true;
  $('logout').hidden = true;
  $('loginView').hidden = false;
  $('questionForm').reset();
  $('questionFields').disabled = false;
  $('sendQuestion').disabled = false;
  $('sendQuestion').textContent = 'Frage senden';
  status('composeStatus');
  for (const id of ['quizBox', 'history', 'partnerGuesses', 'createdQuestions', 'coupons', 'shop', 'wishMoviesList']) $(id).replaceChildren();
}
function displayError(error) {
  if (!api.session) { showLogin(); status('loginStatus', 'Bitte melde dich erneut an.', 'error'); }
  else status('globalStatus', error.message, 'error');
}
function restoreOutbox() {
  if (restoredFor === state.me.id) return;
  restoredFor = state.me.id;
  const saved = storageGet(outboxKey('question'));
  if (saved?.p_id && Array.isArray(saved.p_options) && saved.p_options.length === 4) {
    draft = saved;
    $('questionText').value = saved.p_question;
    saved.p_options.forEach((text, i) => { $(`option${i}`).value = text; });
    const radio = document.querySelector(`input[name="correct"][value="${Number(saved.p_correct_index)}"]`);
    if (radio) radio.checked = true;
    $('explanation').value = saved.p_explanation;
    $('questionFields').disabled = true;
    $('sendQuestion').textContent = 'Übertragung erneut prüfen';
    status('composeStatus', 'Bei dieser Frage fehlt noch die Bestätigung. Erneutes Senden erzeugt keine zweite Kopie.');
  }
  const reward = storageGet(outboxKey('reward'));
  if (reward?.id && rewards.some(r => r.code === reward.code)) pendingReward = reward;
}
async function refresh({ resetQuiz = false } = {}) {
  if (refreshing) { await refreshing; if (resetQuiz && state) renderQuiz(true); return; }
  const ticket = epoch;
  refreshing = (async () => {
    const nextState = await api.snapshot();
    if (ticket !== epoch) return;
    if (nextState.version !== 2) throw new Error('Die Datenbank-Erweiterung fehlt noch. Bitte zuerst 01-update.sql und 02-fragen.sql aus der Update-Anleitung ausführen.');
    state = nextState; rewards = state.rewards; features.attach(state.me);
    notes.attach(state.me);
    moods.attach(state.me, state.partner);
    together.attach(state.me, state.partner);
    $('loginView').hidden = true;
    $('authenticated').hidden = false;
    $('pointsBadge').hidden = false;
    $('logout').hidden = false;
    $('userPoints').textContent = state.points;
    $('greeting').textContent = `Hallo, ${state.me.name}.`;
    $('quizSummary').textContent = state.pending ? `${state.pending} neue ${state.pending === 1 ? 'Frage wartet' : 'Fragen warten'} auf dich.` : 'Du bist auf dem neuesten Stand.';
    $('createTitle').textContent = `Fragen für ${state.partner?.name ?? 'dein Gegenüber'}`;
    $('composeHeading').textContent = `Eine Frage für ${state.partner?.name ?? 'dein Gegenüber'}`;
    restoreOutbox();
    renderQuiz(resetQuiz);
    renderLists();
    renderShop();
    showRoute();
    if (currentView() === 'notes') void notes.load();
    features.route(currentView());
  })();
  try { await refreshing; } finally { refreshing = null; }
}
async function loadWishMovies(title = null) {
  if (loadingMovies) return;
  const ticket = epoch;
  loadingMovies = true;
  $('wishMovieSubmit').disabled = true;
  try {
    const movies = await api.rpc('rq_wunschfilme', { p_title: title });
    if (ticket !== epoch) return;
    $('wishMoviesList').replaceChildren(...movies.map(movie => el('li', '', movie)));
    if (!movies.length) status('wishMoviesStatus', 'Welchen Film wollt ihr zuerst auf die Liste setzen?');
    else if (title !== null) {
      $('wishMovieForm').reset();
      status('wishMoviesStatus', 'Film auf der Liste.', 'success');
    } else status('wishMoviesStatus');
  } catch (error) {
    if (ticket === epoch) status('wishMoviesStatus', error.message, 'error');
  } finally {
    if (ticket === epoch) {
      loadingMovies = false;
      $('wishMovieSubmit').disabled = false;
    }
  }
}

$('wishMovieForm').onsubmit = event => {
  event.preventDefault();
  const title = $('wishMovieTitle').value.trim();
  if (title) void loadWishMovies(title);
};

const ratingLabel = score => score >= 4.5 ? 'Sehr gut' : score >= 3.5 ? 'Gut' :
  score >= 2.5 ? 'Okay' : score >= 1.5 ? 'Schwach' : 'Schlecht';
const ratingNumber = score => score.toLocaleString('de-DE', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const reviewScore = review => (review.food + review.delivery + review.value) / 3;

function renderDeliveryReviews(reviews) {
  const groups = new Map();
  for (const review of reviews) {
    if (!groups.has(review.name_key)) groups.set(review.name_key, []);
    groups.get(review.name_key).push(review);
  }
  const ranked = [...groups.values()].map(items => ({
    name: items[0].name,
    items,
    score: items.reduce((sum, item) => sum + reviewScore(item), 0) / items.length,
  })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'de'));
  const names = $('deliveryNames');
  const list = $('deliveryList');
  names.replaceChildren();
  list.replaceChildren();
  for (const group of ranked) {
    const suggestion = el('option');
    suggestion.value = group.name;
    names.append(suggestion);
    const card = el('article', 'list-item');
    card.append(el('h3', '', group.name));
    card.append(el('strong', '', `★ ${ratingNumber(group.score)} von 5 · ${ratingLabel(group.score)}`));
    card.append(el('p', 'muted', `${group.items.length} von 2 Bewertungen`));
    for (const review of group.items) {
      const detail = el('div', 'list-item');
      detail.append(el('strong', '', `${review.reviewer} · ${ratingNumber(reviewScore(review))} von 5`));
      detail.append(el('p', '', `Geschmack ${review.food}/5 · Lieferung ${review.delivery}/5 · Preis-Leistung ${review.value}/5`));
      if (review.comment) detail.append(el('p', '', review.comment));
      detail.append(el('p', 'muted', dateLabel(review.updated_at)));
      if (review.mine) {
        const edit = el('button', 'text-btn', 'Meine Bewertung bearbeiten');
        edit.type = 'button';
        edit.onclick = () => {
          $('deliveryName').value = review.name;
          $('deliveryFood').value = String(review.food);
          $('deliverySpeed').value = String(review.delivery);
          $('deliveryValue').value = String(review.value);
          $('deliveryComment').value = review.comment;
          $('deliveryName').focus();
        };
        detail.append(edit);
      }
      card.append(detail);
    }
    list.append(card);
  }
  if (!ranked.length) list.append(el('p', 'muted', 'Hier erscheinen eure Bewertungen.'));
}

async function loadDeliveryReviews(review = null) {
  if (loadingDelivery) return;
  const ticket = epoch;
  loadingDelivery = true;
  $('deliverySubmit').disabled = true;
  try {
    const reviews = await api.rpc('rq_lieferdienste', review ?? {});
    if (ticket !== epoch) return;
    renderDeliveryReviews(reviews);
    if (review) {
      $('deliveryForm').reset();
      status('deliveryStatus', 'Bewertung gespeichert.', 'success');
    } else status('deliveryStatus');
  } catch (error) {
    if (ticket === epoch) status('deliveryStatus', error.message, 'error');
  } finally {
    if (ticket === epoch) {
      loadingDelivery = false;
      $('deliverySubmit').disabled = false;
    }
  }
}

$('deliveryForm').onsubmit = event => {
  event.preventDefault();
  const name = $('deliveryName').value.trim();
  if (!name) return;
  void loadDeliveryReviews({
    p_name: name,
    p_food: Number($('deliveryFood').value),
    p_delivery: Number($('deliverySpeed').value),
    p_value: Number($('deliveryValue').value),
    p_comment: $('deliveryComment').value.trim(),
  });
};

function renderCleaning(tasks) {
  const assigned = $('cleaningAssigned');
  const created = $('cleaningCreated');
  const finished = $('cleaningFinished');
  for (const list of [assigned, created, finished]) list.replaceChildren();
  for (const task of tasks) {
    const card = el('article', 'list-item');
    card.append(el('h3', '', task.title));
    card.append(el('strong', '', `+ ${task.points} Punkte · ${task.assignee}`));
    if (task.description) card.append(el('p', '', task.description));
    const labels = {
      open: 'Noch offen',
      submitted: task.mine ? 'Wartet auf deine Bestätigung' : 'Wartet auf Bestätigung',
      approved: 'Erledigt · Punkte gutgeschrieben',
    };
    card.append(el('p', 'muted', labels[task.status]));
    const actionButton = (label, action, className) => {
      const button = el('button', className, label);
      button.type = 'button';
      button.onclick = () => {
        if (action === 'cancel' && !window.confirm('Diese Aufgabe entfernen?')) return;
        if (action === 'approve' && !window.confirm(`${task.points} Punkte für diese Aufgabe gutschreiben?`)) return;
        void loadCleaning({p_action: action, p_id: task.id});
      };
      button.disabled = loadingCleaning;
      button.dataset.cleaningAction = '';
      card.append(button);
    };
    if (task.status === 'approved') {
      finished.append(card);
    } else if (task.mine) {
      if (task.status === 'submitted') {
        actionButton('Bestätigen & Punkte vergeben', 'approve', 'primary');
        actionButton('Noch nicht fertig', 'reopen', 'secondary');
      } else actionButton('Aufgabe entfernen', 'cancel', 'text-btn');
      created.append(card);
    } else {
      if (task.status === 'open') actionButton('Als erledigt melden', 'done', 'primary');
      assigned.append(card);
    }
  }
  for (const list of [assigned, created, finished]) {
    if (!list.children.length) list.append(el('p', 'muted', 'Hier ist noch nichts eingetragen.'));
  }
}

async function loadCleaning(payload = null) {
  if (loadingCleaning || !state?.cleaning_unlocked) return;
  const ticket = epoch;
  const owner = state.me.id;
  const pendingKey = outboxKey('cleaning-task');
  loadingCleaning = true;
  $('cleaningSubmit').disabled = true;
  $('cleaningFields').disabled = true;
  for (const button of document.querySelectorAll('[data-cleaning-action]')) button.disabled = true;
  try {
    const tasks = await api.rpc('rq_cleaning', payload ?? {});
    if (ticket !== epoch || state?.me.id !== owner) return;
    renderCleaning(tasks);
    if (payload?.p_action === 'create') {
      storageSet(pendingKey, null);
      $('cleaningForm').reset();
    }
    if (payload) {
      status('cleaningStatus', payload.p_action === 'approve' ? 'Punkte vergeben!' : 'Gespeichert.', 'success');
      // Der Prämien-Shop verwendet denselben Punktestand.
      if (payload.p_action === 'approve') await refresh();
    } else status('cleaningStatus');
  } catch (error) {
    if (ticket === epoch) status('cleaningStatus', error.message, 'error');
  } finally {
    if (ticket === epoch && state?.me.id === owner) {
      loadingCleaning = false;
      $('cleaningSubmit').disabled = false;
      $('cleaningFields').disabled = false;
      for (const button of document.querySelectorAll('[data-cleaning-action]')) button.disabled = false;
    }
  }
}

$('cleaningForm').onsubmit = event => {
  event.preventDefault();
  if (loadingCleaning || !state?.cleaning_unlocked) return;
  const title = $('cleaningTitle').value.trim();
  const description = $('cleaningDescription').value.trim();
  const points = Number($('cleaningPoints').value);
  if (!title || !Number.isInteger(points) || points < 1) return;
  const key = outboxKey('cleaning-task');
  const saved = storageGet(key);
  const id = saved?.title === title && saved.description === description && saved.points === points
    ? saved.id : crypto.randomUUID();
  storageSet(key, {id, title, description, points});
  void loadCleaning({p_action: 'create', p_id: id, p_title: title, p_description: description, p_points: points});
};

// Das Land kann über die Liste ausgewählt werden, auch wenn es auf der Karte zu klein ist.
const sortedCountries = countryCodes.map(code => ({code, name: countryName(code)}))
  .sort((a, b) => a.name.localeCompare(b.name, 'de'));
for (const country of sortedCountries) {
  const option = el('option', '', `${countryFlag(country.code)} ${country.name}`);
  option.value = country.code;
  $('sweetsCountry').append(option);
}

function updateSweetsNames() {
  const country = $('sweetsCountry').value;
  const names = new Map();
  for (const review of sweetsReviews) {
    if (review.country === country) names.set(review.candy_key, review.candy);
  }
  $('sweetsNames').replaceChildren(...[...names.values()].map(name => {
    const option = el('option');
    option.value = name;
    return option;
  }));
}
$('sweetsCountry').onchange = updateSweetsNames;

function renderSweets(reviews) {
  sweetsReviews = reviews;
  const countries = new Map();
  for (const review of reviews) {
    if (!countries.has(review.country)) countries.set(review.country, new Map());
    const candies = countries.get(review.country);
    if (!candies.has(review.candy_key)) candies.set(review.candy_key, []);
    candies.get(review.candy_key).push(review);
  }
  const codes = [...countries.keys()].sort((a, b) => countryName(a).localeCompare(countryName(b), 'de'));
  drawSweetsMap($('sweetsMap'), new Set(codes));
  $('sweetsMap').setAttribute('aria-label', codes.length ?
    `Entdeckte Länder: ${codes.map(countryName).join(', ')}` : 'Noch keine Länder entdeckt');
  $('sweetsCountryCount').textContent = `${codes.length} ${codes.length === 1 ? 'Land entdeckt' : 'Länder entdeckt'}`;
  updateSweetsNames();
  const list = $('sweetsList');
  list.replaceChildren();
  for (const code of codes) {
    const section = el('section', 'panel');
    section.append(el('h3', '', `${countryFlag(code)} ${countryName(code)}`));
    const ranked = [...countries.get(code).values()].map(items => ({
      items, candy: items[0].candy, score: items.reduce((sum, item) => sum + item.score, 0) / items.length,
    })).sort((a, b) => b.score - a.score || a.candy.localeCompare(b.candy, 'de'));
    const favorites = ranked.filter(item => item.score === ranked[0].score);
    section.append(el('p', '', `🏆 ${favorites.length === 1 ? 'Bestbewertet' : 'Bestbewertet (Gleichstand)'}: ${favorites.map(item => item.candy).join(', ')}`));
    const ranking = el('div', 'list');
    for (const item of ranked) {
      const card = el('article', 'list-item');
      card.append(el('h3', '', item.candy));
      card.append(el('strong', '', `★ ${ratingNumber(item.score)} von 5`));
      card.append(el('p', 'muted', `${item.items.length} von 2 Bewertungen`));
      for (const review of item.items) {
        const detail = el('div', 'list-item');
        detail.append(el('strong', '', `${review.reviewer} · ${review.score}/5`));
        if (review.comment) detail.append(el('p', '', review.comment));
        if (review.mine) {
          const edit = el('button', 'text-btn', 'Meine Bewertung bearbeiten');
          edit.type = 'button';
          edit.onclick = () => {
            $('sweetsCountry').value = review.country;
            updateSweetsNames();
            $('sweetsCandy').value = review.candy;
            $('sweetsScore').value = String(review.score);
            $('sweetsComment').value = review.comment;
            $('sweetsCandy').focus();
          };
          detail.append(edit);
        }
        card.append(detail);
      }
      ranking.append(card);
    }
    section.append(ranking);
    list.append(section);
  }
  if (!codes.length) list.append(el('p', 'muted', 'Eure Weltreise beginnt mit der ersten Bewertung.'));
}

async function loadSweets(review = null) {
  if (loadingSweets || !state?.sweets_unlocked) return;
  const ticket = epoch;
  const owner = state.me.id;
  loadingSweets = true;
  $('sweetsSubmit').disabled = true;
  try {
    const reviews = await api.rpc('rq_sweets', review ?? {});
    if (ticket !== epoch || state?.me.id !== owner) return;
    renderSweets(reviews);
    if (review) {
      $('sweetsForm').reset();
      updateSweetsNames();
      status('sweetsStatus', 'Bewertung gespeichert.', 'success');
    } else status('sweetsStatus');
  } catch (error) {
    if (ticket === epoch) status('sweetsStatus', error.message, 'error');
  } finally {
    if (ticket === epoch && state?.me.id === owner) {
      loadingSweets = false;
      $('sweetsSubmit').disabled = false;
    }
  }
}

$('sweetsForm').onsubmit = event => {
  event.preventDefault();
  const candy = $('sweetsCandy').value.trim();
  if (!candy) return;
  void loadSweets({
    p_country: $('sweetsCountry').value,
    p_candy: candy,
    p_score: Number($('sweetsScore').value),
    p_comment: $('sweetsComment').value.trim(),
  });
};

function renderQuiz(reset = false) {
  // Ein offenes Ergebnis oder eine ungeklärte Übertragung nicht durch Hintergrund-Updates entfernen.
  if (!reset && answer && (answer.busy || answer.result || answer.selected !== null)) return;
  const box = $('quizBox');
  box.replaceChildren();
  shownQuestion = state.next;
  answer = null;
  if (!shownQuestion) {
    box.classList.add('empty');
    box.append(el('span', 'big-icon', '✨'), el('h2', '', state.daily_used >= 5 ? 'Deine fünf Fragen für heute sind erledigt.' : 'Alle aktuellen Fragen sind erledigt.'),
      el('p', '', state.daily_used >= 5 ? 'Ab Mitternacht deutscher Zeit kannst du fünf weitere Fragen beantworten.' : 'Sobald dein Gegenüber neue Fragen erstellt, geht es hier weiter.'));
    const check = el('button', 'secondary', 'Nach neuen Fragen schauen');
    check.onclick = () => refresh({ resetQuiz: true }).catch(displayError);
    box.append(check);
    return;
  }
  box.classList.remove('empty');
  answer = new AnswerSubmission(shownQuestion.id, (id, index) => api.answerQuestion(id, index));
  const question = shownQuestion;
  const submission = answer;
  box.append(el('p', 'counter', `Heute ${state.daily_used}/5 beantwortet · ${state.pending} offen · ${state.answered} insgesamt erledigt`));
  const form = el('form');
  const fields = el('fieldset');
  fields.append(el('legend', '', question.question));
  const labels = [];
  question.options.forEach((text, index) => {
    const label = el('label', 'answer-option');
    const radio = el('input');
    radio.type = 'radio'; radio.name = 'quizAnswer'; radio.value = String(index); radio.required = true;
    label.append(radio, el('span', '', text)); fields.append(label); labels.push(label);
  });
  const send = el('button', 'primary', 'Antwort verbindlich abgeben'); send.type = 'submit';
  const feedback = el('p', 'status'); feedback.setAttribute('role', 'status');
  form.append(fields, send, feedback); box.append(form);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submission.busy || submission.result) return;
    const selected = form.querySelector('input:checked');
    if (!selected) return;
    const ticket = epoch;
    fields.disabled = true; send.disabled = true; feedback.textContent = 'Deine Antwort wird gespeichert …';
    try {
      const result = await submission.submit(Number(selected.value));
      if (!result || ticket !== epoch) return;
      send.hidden = true;
      feedback.textContent = result.already_answered ? 'Diese Frage war bereits erledigt. Es zählt dein erster Versuch.' : 'Dein Versuch ist gespeichert.';
      labels.forEach((label, index) => { label.querySelector('input').checked = index === result.selected_index; });
      labels[result.correct_index].classList.add('correct');
      if (!result.is_correct) labels[result.selected_index].classList.add('wrong');
      const resultBox = el('div', 'result');
      resultBox.append(el('strong', '', result.is_correct ? 'Richtig! 1 Punkt.' : 'Leider falsch. Die Frage ist erledigt.'),
        el('p', '', `Richtige Antwort: ${question.options[result.correct_index]}`));
      if (!result.is_correct) resultBox.append(el('p', '', `Dein Tipp: ${question.options[result.selected_index]}`));
      if (result.explanation) resultBox.append(el('p', '', result.explanation));
      const next = el('button', 'secondary', 'Weiter');
      next.onclick = async () => {
        next.disabled = true;
        try { await refresh({ resetQuiz: true }); status('globalStatus'); }
        catch (error) { next.disabled = false; displayError(error); }
      };
      resultBox.append(next); box.append(resultBox);
      await refresh().catch(displayError);
    } catch (error) {
      if (ticket !== epoch) return;
      send.disabled = false; send.textContent = 'Dieselbe Antwort erneut senden';
      feedback.classList.add('error'); feedback.textContent = error.message;
      if (!api.session) displayError(error);
    }
  };
}
function renderPartnerTips(items) {
  const created = $('createdQuestions'), received = $('partnerGuesses');
  created.replaceChildren(); received.replaceChildren();
  if (!items.length) created.append(el('p', '', 'Du hast noch keine Frage gesendet.'));
  const partner = state.partner?.name || 'Dein Gegenüber';
  for (const item of items) {
    const card = el('article', 'list-item');
    const known = typeof item.is_correct === 'boolean';
    const label = known ? (item.is_correct ? `${partner} hat richtig getippt` : `${partner} hat falsch getippt`)
      : item.answered ? 'Bereits beantwortet' : `Wartet auf ${partner}`;
    card.append(el('span', 'tag', label), el('strong', '', item.question));
    if (known) {
      card.append(el('p', '', `${partner}s Tipp: ${item.selected}`));
      if (!item.is_correct) card.append(el('p', '', `Deine richtige Antwort: ${item.correct}`));
      received.append(card.cloneNode(true));
    }
    created.append(card);
  }
  if (!received.childElementCount) received.append(el('p', '', `Hier siehst du die Ergebnisse, sobald ${partner} eine deiner Fragen beantwortet hat.`));
}
function renderLists() {
  const history = $('history'); history.replaceChildren();
  if (!state.history.length) history.append(el('p', '', 'Du hast noch keine Frage beantwortet.'));
  for (const item of state.history) {
    const card = el('article', 'list-item');
    card.append(el('span', 'tag', `${item.is_correct ? 'Richtig · +1 Punkt' : 'Falsch · 0 Punkte'} · ${dateLabel(item.answered_at)}`),
      el('strong', '', item.question), el('p', '', `Deine Antwort: ${item.selected}`), el('p', '', `Lösung: ${item.correct}`));
    if (item.explanation) card.append(el('p', '', item.explanation)); history.append(card);
  }
  renderPartnerTips(state.created);
  const coupons = $('coupons'); coupons.replaceChildren();
  if (!state.coupons.length) coupons.append(el('p', '', 'Noch keine Gutscheine eingelöst.'));
  for (const item of state.coupons) {
    const card = el('article', 'list-item');
    card.append(el('strong', '', item.title), el('p', '', `${item.owner}: ${item.cost} Punkte · ${dateLabel(item.created_at)}${item.legacy_cost ? ` · Vor dem Update: ${item.legacy_cost} alte Punkte` : ''}`)); coupons.append(card);
  }
}
function renderShop() {
  const shop = $('shop'); shop.replaceChildren();
  $('shopIntro').textContent = 'Löse deine Punkte ein. Dein Gegenüber übernimmt die Planung. Eure Gutscheine bleiben hier sichtbar.';
  for (const reward of rewards) {
    const row = el('article', 'shop-item'); const info = el('div');
    info.append(el('strong', '', reward.title), el('p', '', `${reward.cost} Punkte`));
    const retry = pendingReward?.code === reward.code;
    const button = el('button', 'primary', retry ? 'Einlösung prüfen' : 'Einlösen');
    button.disabled = redeeming || (pendingReward && !retry) || (!retry && state.points < reward.cost);
    button.onclick = async () => {
      if (redeeming) return;
      if (!pendingReward && !confirm(`„${reward.title}“ für ${reward.cost} Punkte einlösen?`)) return;
      pendingReward ??= { id: crypto.randomUUID(), code: reward.code };
      storageSet(outboxKey('reward'), pendingReward);
      const ticket = epoch; redeeming = true; renderShop();
      try {
        const result = await api.redeem(pendingReward.id, pendingReward.code);
        if (ticket !== epoch) return;
        storageSet(outboxKey('reward'), null); pendingReward = null;
        status('globalStatus', `Dein Gutschein „${result.title}“ ist gespeichert.`, 'success');
        await refresh().catch(displayError);
      } catch (error) {
        if (ticket !== epoch) return;
        // Ein bestätigter Validierungsfehler hat nichts eingelöst. Netzwerkfehler bleiben erneut prüfbar.
        if (error.status === 400) { storageSet(outboxKey('reward'), null); pendingReward = null; }
        displayError(error);
      } finally { if (ticket === epoch) { redeeming = false; if (state) renderShop(); } }
    };
    row.append(info, button); shop.append(row);
  }
}

$('questionForm').onsubmit = async event => {
  event.preventDefault();
  if (creating || !state) return;
  const ticket = epoch;
  try {
    if (!draft) {
      const selected = document.querySelector('input[name="correct"]:checked');
      const payload = validateQuestion($('questionText').value, [0, 1, 2, 3].map(i => $(`option${i}`).value), selected ? Number(selected.value) : null, $('explanation').value);
      draft = { p_id: crypto.randomUUID(), ...payload };
      storageSet(outboxKey('question'), draft);
    }
    creating = true; $('sendQuestion').disabled = true; $('questionFields').disabled = true;
    status('composeStatus', 'Deine Frage wird gesendet …');
    await api.createQuestion(draft);
    if (ticket !== epoch) return;
    storageSet(outboxKey('question'), null); draft = null;
    $('questionForm').reset(); $('questionFields').disabled = false; $('sendQuestion').textContent = 'Frage senden';
    status('composeStatus', `Gesendet! Die Frage wartet jetzt auf ${state.partner.name}.`, 'success');
    await refresh().catch(displayError);
  } catch (error) {
    if (ticket !== epoch) return;
    if (error.status === 400 || !draft) {
      if (state) storageSet(outboxKey('question'), null);
      draft = null; $('questionFields').disabled = false;
    }
    status('composeStatus', error.message, 'error');
    $('sendQuestion').textContent = draft ? 'Übertragung erneut prüfen' : 'Frage senden';
    if (!api.session) displayError(error);
  } finally { if (ticket === epoch) { creating = false; $('sendQuestion').disabled = false; } }
};
$('loginForm').onsubmit = async event => {
  event.preventDefault();
  if ($('loginButton').disabled) return;
  $('loginButton').disabled = true; status('loginStatus', 'Anmeldung läuft …');
  try {
    await api.login($('email').value.trim(), $('password').value);
    $('password').value = '';
    await refresh({ resetQuiz: true });
    status('loginStatus'); status('globalStatus');
  } catch (error) {
    // Ein Konto ohne App-Mitgliedschaft bekommt keinen Zugriff.
    if (error.status === 403) await api.logout();
    status('loginStatus', error.status === 400 ? 'E-Mail-Adresse oder Passwort stimmen nicht.' : error.message, 'error');
  } finally { $('loginButton').disabled = false; }
};
$('logout').onclick = async () => {
  $('logout').disabled=true;
  try { await together.beforeLogout(); epoch++; void api.logout(); showLogin(); status('globalStatus'); }
  finally { $('logout').disabled=false; }
};
// Nur die Tipp-Liste aktualisieren, damit eine angekreuzte Antwort im Quiz erhalten bleibt.
let checkingTips = false;
setInterval(async () => {
  if (!state || document.hidden || refreshing) return;
  const view = currentView();
  if (view === 'rechtsabteilung') {
    await legal.route(view, state.me);
    return;
  }
  if (view === 'menu' && (state.wish_movies_unlocked === false || state.delivery_reviews_unlocked === false || state.cleaning_unlocked === false || state.sweets_unlocked === false || state.pubquiz_unlocked === false)) {
    await refresh().catch(displayError);
    return;
  }
  if (view === 'sweets' && state.sweets_unlocked === true) {
    await loadSweets();
    return;
  }
  if (view === 'cleaning' && state.cleaning_unlocked === true) {
    await refresh().catch(displayError);
    return;
  }
  if (view === 'delivery' && state.delivery_reviews_unlocked === true) {
    await loadDeliveryReviews();
    return;
  }
  if (view === 'movies' && state.wish_movies_unlocked === true) {
    await loadWishMovies();
    return;
  }
  if (checkingTips || !['quiz','create'].includes(view)) return;
  const owner = state.me.id, ticket = epoch;
  checkingTips = true;
  try {
    const latest = await api.snapshot();
    if (ticket === epoch && state?.me.id === owner) renderPartnerTips(latest.created);
  } catch { /* Die nächste reguläre Aktualisierung versucht es erneut. */ }
  finally { checkingTips = false; }
}, 20000);
window.addEventListener('hashchange', () => { showRoute(true); if (state) refresh().catch(displayError); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) refresh().catch(displayError); });
window.addEventListener('online', () => { if (state) refresh().catch(displayError); });

if (!api.configured) $('setup').hidden = false;
else if (api.session) refresh({ resetQuiz: true }).catch(error => { showLogin(); status('loginStatus', error.message, 'error'); });
else showLogin();

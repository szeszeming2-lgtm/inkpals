// One chat: the page, the texts, the pictures, and the queue that lets characters answer.
import { data, character, isSaved, chat, openChat, addMessage, saveMessage, removeMessage, saveCharacter, set } from './store.js';
import { readMessage } from './safety.js';
import { MODES, reply, setLine } from './brain.js';
import * as engine from './engine.js';
import { caption, drawNew, drawnUrl, whyNot, wantsPicture, sceneFrom, cleanLooks } from './pictures.js';
import { voices, speak, hush, unlock } from './voice.js';
import { balloon, seedOf } from './balloon.js';
import { h, icon, iconButton, face, tile, guides, bus, toast, time } from './ui.js';

let cur = '', root, log, list, end, box, note;
let follow = true, lastTop = 0;     // stay at the newest text unless the reader scrolled up
const nodes = new Map();            // message id -> element
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const button = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, text);
export const openId = () => cur;

// ---------------------------------------------------------------- the page
export function show(where, cid) {
  const c = character(cid);
  root = where; cur = c ? cid : ''; nodes.clear(); grown.disconnect(); hush();
  if (!c) { log = list = end = null; root.replaceChildren(); return; }
  if (c.unread) { c.unread = 0; saveCharacter(c); }
  list = h('div', { class: 'list', role: 'log', 'aria-label': `Chat with ${c.name}` });
  end = h('div', { class: 'end' });
  log = h('div', { class: 'log', tabindex: '0', role: 'region', 'aria-label': 'Texts' }, h('div', { class: 'column' }, tile(c, { cls: 'cover' }), list, end));
  root.replaceChildren(top(c), h('div', { class: 'page' }, log), composer(c));
  root.style.setProperty('--tint', `var(--${c.tint || 'sky'})`);
  root.classList.toggle('intense', c.mode === 'intense');
  const msgs = openChat(cid);
  for (const m of msgs) add(m);
  if (!msgs.some((m) => m.who === 'me')) list.append(openers());
  dress(0); ending();
  follow = true; lastTop = 0; tall = log.clientHeight; toEnd(true);
  log.addEventListener('scroll', () => { const y = log.scrollTop; if (near()) follow = true; else if (y < lastTop - 2) follow = false; lastTop = y; }, { passive: true });
  grown.observe(log); grown.observe(log.firstChild);
  if (engine.state.phase === 'saved' && !engine.isPhone) wake();
}

function top(c) {
  const mode = (key) => h('button', { type: 'button', class: 'mode', 'aria-pressed': String((c.mode || 'chill') === key), title: MODES[key].hint, onclick: () => setMode(c, key) }, MODES[key].label);
  return h('header', { class: 'bar' },
    h('a', { class: 'ib back', href: '#/', 'aria-label': 'Back to all characters', title: 'Back to all characters' }, icon('back')),
    face(c, 'bar-face'),
    h('div', { class: 'bar-name' }, h('h2', {}, c.name), h('p', {}, 'Made-up character')),
    h('div', { class: 'modes', role: 'group', 'aria-label': 'Mood of this chat' }, mode('chill'), mode('intense')),
    iconButton('edit', `Edit ${c.name}`, () => bus.emit('edit', c.id)));
}
function setMode(c, key) {
  if ((c.mode || 'chill') === key) return;
  c.mode = key; if (isSaved(c.id)) saveCharacter(c);
  root.classList.toggle('intense', key === 'intense');
  root.querySelectorAll('.mode').forEach((b, i) => b.setAttribute('aria-pressed', String(['chill', 'intense'][i] === key)));
  if (chat(c.id).some((m) => m.who === 'me')) push(c.id, { who: 'site', kind: 'mood', text: `${MODES[key].label}: ${MODES[key].hint.toLowerCase()}` });
}

const openers = () => h('div', { class: 'openers' }, ['What are you up to?', 'Tell me something about you.', 'Send me a picture of you.'].map((l) => button(l, () => send(l), 'chip')));

function composer(c) {
  box = h('textarea', { rows: 1, maxLength: 600, enterkeyhint: 'send', autocomplete: 'off', placeholder: `Text ${c.name}`, 'aria-label': `Text ${c.name}` });
  note = h('p', { class: 'blocked', role: 'alert', hidden: true });
  box.oninput = () => { grow(); note.hidden = true; if (box.value) hold(cur, 1600); };
  box.onfocus = () => { if (engine.state.phase === 'saved') wake(); };
  box.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  const form = h('form', { class: 'composer', onsubmit: (e) => { e.preventDefault(); if (send(box.value)) { box.value = ''; grow(); } box.focus({ preventScroll: true }); } },
    note, iconButton('picture', `Draw a picture of ${c.name}`, () => bus.emit('picture', cur), 'pic-btn'), box, h('button', { type: 'submit', class: 'btn send' }, h('span', {}, 'Send'), icon('send')));
  return form;
}
const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight + 4, 132)}px`; };

// ---------------------------------------------------------------- messages on the page
function add(m) {
  const el = build(m), b = el.querySelector?.(':scope > .bubble');
  nodes.set(m.id, el); list.append(el); if (b) hug(b);
  return el;
}
function build(m) {
  if (m.kind === 'mood') return h('p', { class: 'mood' }, m.text);
  if (m.kind === 'help') return helpCard();
  if (m.kind === 'pic') return picture(m);
  return h('div', { class: `msg ${m.who}` }, bubble(m, m.kind === 'action' ? 'action' : 'bubble'));
}
function bubble(m, cls) {
  const b = h('div', { class: cls, tabindex: '0', role: 'button', 'aria-expanded': 'false', 'aria-label': `${m.who === 'me' ? 'You' : character(m.chat)?.name}: ${m.text}` }, h('p', {}, m.text));
  b.onclick = () => { if (!getSelection()?.toString()) tools(m, b); };
  b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tools(m, b); } };
  return b;
}
/** Tap a text to see what you can do with it. */
function tools(m, b) {
  const row = b.parentNode, had = row.querySelector('.tools');
  list.querySelectorAll('.tools').forEach((t) => { t.parentNode.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false'); t.remove(); });
  if (had) return;
  b.setAttribute('aria-expanded', 'true');
  const msgs = chat(m.chat), after = msgs.slice(msgs.indexOf(m) + 1);
  row.append(h('div', { class: 'tools' },
    m.who === 'them' && voices().length ? button('Listen', () => speak(character(m.chat), m.text)) : null,
    m.who === 'me' && !after.some((x) => x.who === 'me' || x.kind === 'pic') ? button('Edit', () => edit(m)) : null,
    button('Copy', async () => { try { await navigator.clipboard.writeText(m.text); toast('Copied'); } catch { toast('Copying isn’t allowed here'); } }),
    button('Delete', () => { take(m); dress(0); ending(); bus.emit('cast'); })));
  row.querySelector('.tools').scrollIntoView({ block: 'nearest' });
}
function take(m) { nodes.get(m.id)?.remove(); nodes.delete(m.id); removeMessage(m); }
/** Put your last text back in the box. It and its answer are taken out of the chat. */
function edit(m) {
  const msgs = chat(m.chat); for (const x of msgs.slice(msgs.indexOf(m))) take(x);
  box.value = m.text; grow(); dress(0); ending(); bus.emit('cast'); box.focus({ preventScroll: true });
}

/** Shrink a balloon to its longest line, the way a letterer would. */
function hug(el) {
  const p = el.querySelector('p'); if (!p) return;
  p.style.width = '';
  const r = document.createRange(); r.selectNodeContents(p);
  const lines = [...r.getClientRects()]; if (lines.length < 2) return;
  p.style.width = `${Math.ceil(Math.max(...lines.map((l) => l.right)) - Math.min(...lines.map((l) => l.left))) + 1}px`;
}
let hugged = 0;
const hugAll = () => { if (!list || list.clientWidth === hugged) return; hugged = list.clientWidth; list.querySelectorAll('.bubble').forEach(hug); };
document.fonts?.ready.then(() => { hugged = 0; hugAll(); });

/** Balloons depend on their neighbours: only the last text in a row gets the tail. */
function dress(from) {
  const msgs = chat(cur);
  for (let i = Math.max(0, from); i < msgs.length; i++) {
    const m = msgs[i], el = nodes.get(m.id)?.querySelector(':scope > .bubble');
    if (!el || m.who !== 'them') continue;
    const next = msgs[i + 1], tail = !(next && next.who === 'them' && next.kind === 'text');
    const kind = m.mood === 'intense' ? (/!["’”]?$/.test(m.text) && m.text.length < 48 ? 'shout' : 'tense') : 'ink';
    el.parentNode.classList.toggle('last', tail);
    if (el.classList.contains('shout') !== (kind === 'shout')) { el.classList.toggle('shout', kind === 'shout'); hug(el); }
    balloon(el, { kind, tail: tail && kind !== 'shout', seed: seedOf(m.id) });
  }
}

const near = () => log.scrollHeight - log.scrollTop - log.clientHeight < 60;
let tall = 0;
const grown = new ResizeObserver((all) => {   // new texts, pictures, or the keyboard opening
  hugAll(); if (!log) return;
  const less = tall - log.clientHeight; tall = log.clientHeight;
  if (follow) toEnd(all.some((e) => e.target === log)); else if (less > 0) log.scrollTop += less;   // keep the texts you were reading above the keyboard
});
function toEnd(jump) { const el = log; if (el) requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: jump || calm.matches ? 'instant' : 'smooth' })); }

function push(cid, m) {
  const msg = addMessage(cid, m);
  if (cur === cid) {
    list.querySelector('.openers')?.remove();
    const el = add(msg); if (m.who !== 'site') el.classList.add('new');
    dress(chat(cid).length - 2); ending(); if (m.who === 'me') { follow = true; toEnd(); }
  } else if (m.who === 'them') { const c = character(cid); if (c) { c.unread = (c.unread || 0) + 1; saveCharacter(c); } }
  bus.emit('cast');
  return msg;
}

function helpCard() {
  return h('section', { class: 'help', 'aria-label': 'Help from real people' },
    h('h3', {}, 'This one is for a real person'),
    h('p', {}, 'It sounds like things are very heavy right now. You deserve someone who can really help, and a made-up character can’t. Please tell someone you trust today.'),
    h('p', {}, h('a', { href: 'https://findahelpline.com', target: '_blank', rel: 'noopener noreferrer' }, 'Find a free helpline in your country'), '. In danger right now? Call your local emergency number.'));
}

// ---------------------------------------------------------------- writing
/** Returns false when the text wasn't sent, so it stays in the box to be changed. */
function send(raw) {
  const text = String(raw || '').trim(), cid = cur;
  if (!text || !cid) return false;
  const what = readMessage(text);
  if (what === 'block') { note.textContent = 'This can’t be sent. Inkpals has no sexual chat. Change it and try again.'; note.hidden = false; return false; }
  note.hidden = true;
  if (character(cid).voice?.on) unlock();
  for (const m of chat(cid)) if (m.alts) { delete m.alts; delete m.alt; saveMessage(m); }
  const pic = what === 'ok' && wantsPicture(text);
  push(cid, { who: 'me', kind: 'text', text, ...(what === 'help' ? { aside: true } : what === 'ok' && !pic ? { wait: true } : {}) });
  if (what === 'help') push(cid, { who: 'site', kind: 'help', text: '' });
  else if (what !== 'ok') siteLine(cid, setLine(what, lastSaid(cid)));
  else if (pic) picFor(cid, text);
  else { hold(cid, 900); ending(); work(); }
  if (longSitting()) push(cid, { who: 'site', kind: 'mood', text: 'You’ve been texting for an hour. Good moment for a break.' });
  return true;
}
/** True once for every full hour of texting without a real pause. */
function longSitting() {
  const t = Date.now(), old = data.kv.sitting, s = old && t - old.last < 15 * 60e3 ? { ...old, last: t } : { start: t, last: t, told: 0 }, hours = Math.floor((t - s.start) / 36e5), tell = hours > s.told;
  s.told = hours; set('sitting', s);
  return tell;
}
const lastSaid = (cid) => [...chat(cid)].reverse().find((m) => m.who === 'them' && m.kind === 'text')?.text;
/** A line the site writes itself, after a natural pause. */
async function siteLine(cid, text) {
  typing.add(cid); if (cur === cid) ending();
  await sleep(calm.matches ? 200 : 1100);
  typing.delete(cid);
  if (character(cid)) push(cid, { who: 'them', kind: 'text', text, set: true, mood: character(cid).mode });
}
/** They asked for a picture in the chat: draw one from this character's looks. */
async function picFor(cid, text) {
  const looks = cleanLooks(character(cid).looks);
  if (!navigator.onLine) return siteLine(cid, 'No signal for pictures right now. Ask me again when you’re online.');
  if (!Object.keys(looks).length) { await siteLine(cid, 'You tell me. What do I look like?'); if (cur === cid) bus.emit('picture', cid); return; }
  await siteLine(cid, ['Give me a second.', 'Fine. One picture.', 'All right, hang on.', 'Okay, but you asked for it.'][Math.floor(Math.random() * 4)]);
  if (character(cid)) askPicture(cid, looks, sceneFrom(text));
}

// ---------------------------------------------------------------- answering
const typing = new Set();          // chats where the site is about to write a line
const settle = new Map();          // chat id -> don't answer before this moment
let busy = '';                     // the chat being answered right now
const waiting = (cid) => chat(cid).some((m) => m.wait);
function hold(cid, ms) { settle.set(cid, ms ? Math.max(settle.get(cid) || 0, Date.now() + ms) : 0); }
function wake() { engine.start().catch(() => {}); }

/** Answer every chat that is waiting, the open one first. Several quick texts get one answer together. */
export async function work() {
  if (busy) return;
  const cid = [cur, ...data.characters.map((c) => c.id)].find((x) => x && character(x) && waiting(x));
  if (!cid) return;
  const phase = engine.state.phase;
  if (phase === 'saved') { wake(); return; }
  if (phase !== 'ready') return;
  busy = cid;
  try {
    while (Date.now() < (settle.get(cid) || 0)) await sleep(120);
    const c = character(cid), msgs = chat(cid), asked = msgs.filter((m) => m.wait);
    if (!c || !asked.length) return;
    if (cur === cid) ending();
    const mode = c.mode || 'chill';
    const r = await reply(engine.ask, c, msgs, { mode, you: data.kv.you, about: data.kv.about, budget: engine.BRAIN.budget, tried: (asked[asked.length - 1].alts || []).flat().filter((x) => x.kind === 'text').map((x) => x.text) });
    const still = asked.filter((m) => chat(cid).includes(m));
    if (!character(cid) || !still.length) return;   // deleted or taken back while the answer was being written
    const texts = r.texts.map((t) => ({ kind: t.action ? 'action' : 'text', text: t.text, mood: mode })), from = still[still.length - 1];
    if (from.alts) { from.alts.push(texts); from.alt = from.alts.length - 1; }
    for (const m of still) { delete m.wait; saveMessage(m); }
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      if (i || t.text.length > 40) { typing.add(cid); if (cur === cid) ending(); await sleep(calm.matches ? 80 : Math.min(1500, 300 + t.text.length * 14)); typing.delete(cid); }
      if (!chat(cid).includes(from)) return;
      push(cid, { who: 'them', ...t });
      if (c.voice?.on && cur === cid && t.kind === 'text') speak(c, t.text, { queue: true });
    }
  } catch { giveBack(cid); /* the engine has already said what went wrong */ } finally {
    typing.delete(cid); busy = ''; if (cur) ending();
    if (engine.state.phase === 'ready') setTimeout(work, 60);
  }
}

/** The newest answer and the text it belongs to. Only that one can be flipped or written again. */
function lastTurn(msgs) {
  const turn = []; let i = msgs.length - 1;
  for (; i >= 0; i--) { const m = msgs[i]; if (m.who === 'them' && (m.kind === 'text' || m.kind === 'action')) turn.unshift(m); else if (m.kind !== 'mood') break; }
  return turn.length && msgs[i]?.who === 'me' && !turn.some((m) => m.set) ? { turn, from: msgs[i] } : null;
}
function flip(step) {
  const t = lastTurn(chat(cur)), to = (t?.from.alt || 0) + step; if (!t?.from.alts?.[to]) return;
  t.from.alt = to; saveMessage(t.from); for (const m of t.turn) take(m);
  for (const x of t.from.alts[to]) push(cur, { who: 'them', ...x });
}
/** Ask for a different answer. The old one is kept, so nothing is lost if the new one never comes. */
function another() {
  const cid = cur, t = lastTurn(chat(cid)); if (!t || waiting(cid)) return;
  t.from.alts ||= [t.turn.map(({ kind, text, mood }) => ({ kind, text, mood }))]; t.from.alt ||= 0;
  if (t.from.alts.length >= 8) { toast('That’s eight answers. Pick one, or write something new.'); return; }
  t.from.wait = true; saveMessage(t.from); for (const m of t.turn) take(m);
  dress(0); hold(cid, 0); ending(); work();
}
function giveBack(cid) {
  for (const m of chat(cid).filter((x) => x.wait && x.alts?.length)) { delete m.wait; saveMessage(m); for (const x of m.alts[m.alt || 0]) push(cid, { who: 'them', ...x }); if (cur === cid) toast('No new answer came, so the old one is back.'); }
}

// ---------------------------------------------------------------- the end of the page: what you're waiting for
let endMark = '';
export function ending() {
  if (!cur || !end) return;
  const c = character(cur), s = engine.state, wants = waiting(cur);
  const t = !wants && !typing.has(cur) && busy !== cur && ['ready', 'saved', 'loading'].includes(s.phase) && lastTurn(chat(cur));
  let kind = '';
  if (typing.has(cur) || (wants && s.phase === 'ready')) kind = 'writing';
  else if (wants) kind = { none: 'card', unsupported: 'card', error: 'card', downloading: 'card', loading: 'waking', saved: 'waking', checking: 'waking' }[s.phase] || '';
  else if (t) kind = 'answers';
  const mark = [cur, kind, kind === 'card' ? s.phase : kind === 'answers' ? `${t.from.id} ${t.from.alt || 0} ${t.from.alts?.length || 1}` : ''].join(' ');
  if (mark !== endMark || !end.firstChild !== !kind) {
    endMark = mark;
    end.replaceChildren(...(kind === 'card' ? [brainCard(c)] : kind === 'answers' ? [answers(t.from)] : kind ? [pencilled(c, kind)] : []));
  }
  if (s.phase === 'downloading') progress();
}
function answers(from) {
  const n = from.alts?.length || 1, at = (from.alt || 0) + 1, arrow = (name, label, step, off) => { const b = iconButton(name, label, () => flip(step)); b.disabled = off; return b; };
  return h('div', { class: 'answers' }, n > 1 ? [arrow('back', 'Answer before', -1, at === 1), h('span', { role: 'status' }, `${at} of ${n}`), arrow('next', 'Next answer', 1, at === n)] : null, button('Another answer', another, 'link'));
}
function pencilled(c, kind) {
  const t = document.createElement('template');
  t.innerHTML = '<svg class="scribble" viewBox="0 0 76 22" width="76" height="22" aria-hidden="true"><path d="M4 13c5-9 8-9 9-3s4 7 8-1 7-6 8 1 5 6 9-2 6-5 8 1 5 6 9-1 6-6 9-1 5 4 8-1"/></svg>';
  const b = h('div', { class: 'bubble' }, t.content.firstChild, h('span', { class: kind === 'waking' ? '' : 'sr' }, kind === 'waking' ? 'Waking up' : `${c.name} is writing`));
  requestAnimationFrame(() => balloon(b, { kind: 'pencil', seed: seedOf(c.id) }));
  return h('div', { class: 'msg them pencil' }, b);
}

function brainCard(c) {
  const s = engine.state, { mb } = engine.BRAIN, card = (...kids) => h('section', { class: 'brain' }, ...kids);
  if (s.phase === 'downloading') return card(h('h3', {}, 'Downloading the chat brain'), h('div', { class: 'meter', role: 'progressbar', 'aria-label': 'Download', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i')), h('p', { class: 'mb' }), h('p', {}, `Keep this page open. You can keep writing: ${c.name} reads it all and answers when it’s done.`));
  if (s.phase === 'unsupported') return card(h('h3', {}, 'This browser can’t run the chat brain'), h('p', {}, s.reason), h('p', {}, 'Making characters and drawing pictures still works here.'));
  if (s.phase === 'error') return card(h('h3', {}, 'The chat brain stopped'), h('p', {}, s.reason), h('div', { class: 'row' }, button('Try again', wake, 'btn')));
  return card(h('h3', {}, `${c.name} needs the chat brain to answer`),
    h('p', {}, `It’s one download of ${mb} MB. After that, texting is free, has no limit, works without internet, and your chats never leave this device.`),
    h('div', { class: 'row' }, button(`Download ${mb} MB`, wake, 'btn')),
    h('p', { class: 'small-print' }, engine.isPhone ? 'Use Wi-Fi. Phones from the last few years work best.' : 'Use Wi-Fi or a cable, not mobile data.'));
}
function progress() {
  const s = engine.state, m = end.querySelector('.meter'); if (!m) return;
  const part = s.total ? Math.round((s.mb / s.total) * 100) : 0;
  m.firstChild.style.width = `${part}%`; m.setAttribute('aria-valuenow', String(part));
  end.querySelector('.mb').textContent = s.mb ? `${s.mb} of ${s.total} MB` : 'Starting the download';
}

let was = '';
engine.onChange((s) => {
  if (s.phase === 'error' && was !== 'error') for (const c of data.characters) giveBack(c.id);
  ending();
  if (s.phase === 'saved' || (s.phase === 'ready' && was !== 'ready')) work();
  was = s.phase;
});

// ---------------------------------------------------------------- pictures in the chat
const HANDOVER = ['Here. Be nice about it.', 'There you go.', 'This one turned out all right.', 'Don’t zoom in.', 'Done. You owe me one.'];
export async function askPicture(cid, looks, scene) {
  const m = push(cid, { who: 'them', kind: 'pic', text: caption(scene), spec: { looks, scene }, state: 'queued' });
  if (await sketch(m)) push(cid, { who: 'them', kind: 'text', text: HANDOVER[Math.floor(Math.random() * HANDOVER.length)], set: true, mood: character(cid).mode });
}
async function sketch(m) {
  const here = () => chat(m.chat).includes(m);
  try {
    m.drawn = await drawNew(m.spec, (step, left) => { if (m.state !== step) { m.state = step; repaint(m); } if (step !== 'drawing') tick(m, left); }, here);
    if (!m.drawn) return false;
    m.state = 'done';
  } catch (e) { m.state = 'failed'; m.why = whyNot(e); }
  if (!here()) return false;
  saveMessage(m); repaint(m);
  return m.state === 'done';
}
function repaint(m) { const old = nodes.get(m.id); if (!old) return; const el = picture(m); old.replaceWith(el); nodes.set(m.id, el); }
function tick(m, left) { const s = nodes.get(m.id)?.querySelector('.when'); if (s) s.textContent = `${m.state === 'again' ? 'Someone on your network just used the free drawing. Trying again' : 'The free service draws one picture every 45 s. Starting'} in ${time(left)}`; }

function picture(m) {
  const c = character(m.chat), fig = h('figure', { class: `pic ${m.state}` }), gone = () => { take(m); dress(0); ending(); bus.emit('cast'); };
  if (m.state === 'done') {
    const im = h('img', { alt: `${c?.name}: ${m.text}`, referrerPolicy: 'no-referrer', width: 832, height: 704 });
    im.onerror = () => { im.replaceWith(h('div', { class: 'frame' }, guides(), h('p', { class: 'when' }, 'This picture needs the internet.'))); };
    im.src = drawnUrl(m.drawn);
    fig.append(im, h('figcaption', {}, h('span', {}, m.text), h('div', { class: 'row' },
      button('Draw another', () => askPicture(m.chat, m.spec.looks, m.spec.scene), 'link'),
      button('Use as profile picture', () => { c.drawn = m.drawn; c.pic = c.picId = c.face = ''; saveCharacter(c); bus.emit('cast'); show(root, c.id); toast(`${c.name} has a new profile picture`); }, 'link'),
      button('Delete', gone, 'link'))));
  } else {
    fig.append(h('div', { class: 'frame' }, guides(), h('p', { class: 'when', role: 'status' }, m.state === 'drawing' ? 'Drawing. This takes about 5 seconds' : m.state === 'failed' ? m.why || 'The page was closed before this was drawn.' : 'Waiting for the next free drawing')),
      h('figcaption', {}, h('span', {}, m.text), m.state === 'failed' ? h('div', { class: 'row' }, button('Draw it', () => sketch(m), 'link'), button('Delete', gone, 'link')) : null));
  }
  return h('div', { class: 'msg them' }, fig);
}

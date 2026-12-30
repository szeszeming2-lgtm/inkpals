// Inkpals: the home page, the sheets, and what ties the screens together.
import { load, data, character, isSaved, chat, saveCharacter, removeCharacter, clearChat, eraseAll, set, put, del, id, remembers } from './store.js';
import { CAST, TAGS } from './cast.js';
import * as engine from './engine.js';
import { show, openId, work, askPicture } from './thread.js';
import { LOOKS, SCENE, cleanLooks, cleanScene, drawNew, whyNot, wait, shrink } from './pictures.js';
import { formProblems } from './safety.js';
import { voices, speak, hush, PITCH } from './voice.js';
import { toCode, fromCode } from './share.js';
import { h, face, tile, lineOf, guides, bus, sheet, sure, toast, chips, time } from './ui.js';

const app = document.getElementById('app'), panels = document.getElementById('panels'), thread = document.getElementById('thread'), discover = document.getElementById('discover'), strip = document.getElementById('strip');
const wide = matchMedia('(min-width: 860px)');
const TINT_NAMES = { sky: 'Sky', rose: 'Rose', marigold: 'Marigold', leaf: 'Leaf', peach: 'Peach', stone: 'Stone' };
const button = (text, onclick, cls = 'btn') => h('button', { type: 'button', class: cls, onclick }, text);

// ---------------------------------------------------------------- your chats
function snippet(c) {
  const m = [...chat(c.id)].reverse().find((x) => x.kind !== 'mood');
  if (!m) return lineOf(c) || 'Say hi';
  if (m.kind === 'pic') return 'Sent a picture';
  if (m.kind === 'help') return 'Please talk to a real person';
  return (m.who === 'me' ? 'You: ' : '') + m.text;
}
const kept = new Map();   // character id -> panel: only redrawn when something on it changes
const blank = h('button', { type: 'button', class: 'panel fresh', onclick: () => openCharacter() }, h('span', { class: 'cut' }, guides()), h('span', { class: 'panel-text' }, h('strong', {}, 'Add a character'), h('span', { class: 'snip' }, 'Name, personality, picture')));
const mine = h('h2', { class: 'section' }, 'Your chats');
function panel(c, i) {
  const old = kept.get(c.id), text = snippet(c), here = openId() === c.id, sig = JSON.stringify([c.name, c.tint, c.unread, text, here, i % 2]), pic = JSON.stringify([c.picId, c.drawn, c.pic, c.face]);
  if (old?.sig === sig && old.pic === pic) return old.el;
  const faceEl = old?.pic === pic ? old.faceEl : face(c);
  const el = h('a', { class: `panel${i % 2 ? ' flip' : ''}`, href: `#/c/${c.id}`, style: { '--tint': `var(--${c.tint || 'sky'})` }, 'aria-current': here ? 'page' : null },
    h('span', { class: 'cut' }, faceEl),
    h('span', { class: 'panel-text' }, h('strong', {}, c.name), c.unread ? h('span', { class: 'unread' }, c.unread === 1 ? '1 new text' : `${c.unread} new texts`) : null, h('span', { class: 'snip' }, text)));
  kept.set(c.id, { sig, el, pic, faceEl });
  return el;
}
function list() {
  const chats = [...data.characters].sort((a, b) => b.lastAt - a.lastAt), want = [blank, ...(chats.length ? [mine, ...chats.map(panel)] : [])];
  want.forEach((el, i) => { if (panels.children[i] !== el) panels.insertBefore(el, panels.children[i] || null); });
  while (panels.children.length > want.length) panels.lastChild.remove();
}

// ---------------------------------------------------------------- find someone to text
const find = { tag: '', q: '' }, spread = h('div', { class: 'spread' });
function browse() {
  const q = find.q.trim().toLowerCase(), hits = CAST.filter((c) => (!find.tag || c.tags.includes(find.tag)) && (!q || [c.name, c.line, c.personality, ...c.tags].join(' ').toLowerCase().includes(q)));
  spread.replaceChildren(...(hits.length ? rows(hits)
    : [h('div', { class: 'none' }, h('p', {}, q ? `Nobody here matches “${find.q.trim()}”.` : 'Nobody here yet.'), button('Add your own', () => openCharacter(null, q ? { name: find.q.trim().slice(0, 40) } : {})))]));
}
/** Cut the page into strips: which panel starts a row, which ends it, and which one is the big one. */
function rows(cast) {
  const across = panelsAcross(), out = [];
  for (let i = 0; i < cast.length;) {
    const left = cast.length - i, n = left === across + 1 && across > 2 ? across - 1 : Math.min(across, left), big = out.length % 2 ? n - 1 : 0;   // never one lonely panel at the end
    out.push(h('div', { class: `cells${n < across ? ` only${n}` : ''}` }, cast.slice(i, i + n).map((c, k) => tile(c, { href: `#/c/${c.id}`, cls: `${k ? '' : 'start'} ${k === n - 1 ? 'stop' : ''} ${k === big ? 'big' : ''}` }))));
    i += n;
  }
  return out;
}
const panelsAcross = () => { const w = spread.clientWidth || innerWidth; return w > 1100 ? 4 : w > 560 ? 3 : 2; };
function buildDiscover() {
  const search = h('input', { type: 'search', id: 'search', autocomplete: 'off', placeholder: 'Name or idea, like “detective”', enterkeyhint: 'search' });
  search.oninput = () => { find.q = search.value; browse(); };
  const tags = h('div', { class: 'chips', role: 'group', 'aria-label': 'Kind of character' }, Object.entries({ '': 'All', ...TAGS }).map(([key, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(find.tag === key), onclick: (e) => { find.tag = key; tags.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); browse(); } }, name)));
  discover.replaceChildren(h('div', { class: 'find' }, h('h2', { class: 'section' }, 'Find someone to text'), h('div', { class: 'search' }, h('label', { for: 'search', class: 'sr' }, 'Search characters'), search), tags), spread);
  browse();
  let across = panelsAcross(); new ResizeObserver(() => { if (spread.clientWidth && panelsAcross() !== across) { across = panelsAcross(); browse(); } }).observe(spread);
}

// ---------------------------------------------------------------- moving around
let homeTop = 0;
async function route() {
  const code = location.hash.match(/^#\/new\/([\w-]+)$/)?.[1], cid = location.hash.match(/^#\/c\/([\w-]+)$/)?.[1], c = cid && character(cid), was = app.dataset.view;
  if (was === 'home' && c) homeTop = app.scrollTop;
  app.dataset.view = c ? 'thread' : 'home';
  if ((c ? cid : '') !== openId()) show(thread, c ? cid : '');
  if (!c && was === 'thread') app.scrollTop = homeTop;
  document.title = c ? `${c.name} on Inkpals` : 'Inkpals: text anime characters';
  list(); work();
  if (cid && !c) { toast('That character isn’t on this device.'); history.replaceState(null, '', '#/'); }
  if (code) {
    history.replaceState(null, '', '#/');
    const got = await fromCode(code);
    if (got) openCharacter(null, got, true); else toast('That link is broken. Ask for a new one.');
  }
}

// ---------------------------------------------------------------- the character sheet
function openCharacter(cid, start, shared = false) {
  const old = cid && character(cid), saved = cid && isSaved(cid);
  const d = old ? structuredClone(old) : { tint: Object.keys(TINT_NAMES)[data.characters.length % 6], looks: {}, ...(start || data.kv.draft || {}) };
  let blob = null, drawing = false, s;
  const keep = () => { if (!old && !shared) set('draft', { name: d.name, line: d.line, personality: d.personality, talk: d.talk, relation: d.relation, greeting: d.greeting, looks: d.looks, tint: d.tint }); };
  const fields = {};
  const field = (key, label, hint, { rows = 0, max = 200 } = {}) => {
    const el = h(rows ? 'textarea' : 'input', { id: `f-${key}`, maxLength: max, 'aria-describedby': `h-${key} e-${key}`, ...(rows ? { rows } : { type: 'text' }), autocomplete: 'off' });
    el.value = d[key] || '';
    const err = h('p', { class: 'err', id: `e-${key}`, hidden: true });
    fields[key] = { el, set: (msg) => { err.textContent = msg || ''; err.hidden = !msg; el.setAttribute('aria-invalid', String(!!msg)); } };
    el.oninput = () => { d[key] = el.value; fields[key].set(''); keep(); };
    el.onblur = () => { const p = formProblems({ [key]: el.value })[key]; if (p) fields[key].set(p); };
    return h('div', { class: 'field' }, h('label', { for: `f-${key}`, class: 'label' }, label), h('p', { class: 'hint', id: `h-${key}` }, hint), el, err);
  };

  // Picture
  const view = h('div', { class: 'portrait' }), file = h('input', { type: 'file', accept: 'image/*', hidden: true, id: 'f-file', 'aria-label': 'Picture file' });
  const off = button('Take picture off', () => { blob = null; d.picId = d.pic = ''; d.drawn = null; preview(); }, 'link'), drawBtn = button('Draw a portrait', portrait, 'btn plain');
  function preview() { view.replaceChildren(face(d)); off.hidden = !(blob || d.picId || d.drawn || d.pic); if (blob) view.firstChild.replaceChildren(h('img', { alt: 'Your picture', src: URL.createObjectURL(blob) })); }
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try { blob = await shrink(f); d.drawn = null; d.pic = d.face = ''; preview(); } catch { toast('That file isn’t a picture this browser can open. Try a JPG or PNG.'); }
  };
  async function portrait() {
    if (drawing) return;
    if (!Object.keys(cleanLooks(d.looks)).length) { toast('Pick some looks first, then draw.'); s.el.querySelector('#looks').scrollIntoView({ block: 'start' }); return; }
    if (!navigator.onLine) { toast('Drawing needs the internet. Texting works without it.'); return; }
    drawing = true; view.classList.add('busy');
    try {
      const got = await drawNew({ looks: d.looks, portrait: true, tint: d.tint }, (step, left) => { drawBtn.textContent = step === 'drawing' ? 'Drawing' : `Drawing in ${time(left)}`; }, () => s.el.open);
      if (!got) return;
      blob = null; d.drawn = got; d.picId = d.pic = d.face = ''; preview(); view.scrollIntoView({ block: 'nearest' });
    } catch (e) { toast(whyNot(e)); } finally { view.classList.remove('busy'); drawing = false; drawBtn.textContent = 'Draw another portrait'; }
  }

  const tint = h('div', { class: 'tints', role: 'group', 'aria-label': 'Paper colour' }, Object.entries(TINT_NAMES).map(([k, name]) => h('button', { type: 'button', class: 'tint', style: { '--tint': `var(--${k})` }, title: name, 'aria-label': name, 'aria-pressed': String(d.tint === k), onclick: (e) => { d.tint = k; keep(); tint.querySelectorAll('.tint').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
  const made = h('input', { type: 'checkbox', id: 'f-made', checked: !!old }), madeErr = h('p', { class: 'err', hidden: true, role: 'alert' });
  made.onchange = () => { madeErr.hidden = true; };

  async function save() {
    const v = Object.fromEntries(Object.keys(fields).map((k) => [k, (d[k] || '').trim()])), wrong = formProblems(v);
    if (!v.name) wrong.name = 'Give them a name.';
    if (v.personality.length < 3) wrong.personality = 'Say what they’re like. One sentence is enough.';
    for (const [k, f] of Object.entries(fields)) f.set(wrong[k]);
    const first = Object.keys(fields).find((k) => wrong[k]);
    if (first) { fields[first].el.focus(); return; }
    if (!made.checked) { madeErr.textContent = 'Tick this to save. Inkpals is only for made-up characters.'; madeErr.hidden = false; made.focus(); return; }
    const c = { id: id(), mode: 'chill', ...(old || {}), ...v, looks: cleanLooks(d.looks), tint: d.tint, drawn: d.drawn || null, pic: d.pic || '', face: d.face || '', picId: d.picId || '', voice: d.voice };
    if (blob) { c.picId = id(); await put('pics', { id: c.picId, blob }); }
    if (old?.picId && old.picId !== c.picId) del('pics', old.picId);
    if (chat(c.id).every((m) => m.unsaved)) chat(c.id).length = 0;   // not texted yet: start with the new first text
    await saveCharacter(c);
    if (!old && !shared) set('draft', null);
    s.close();
    if (openId() === c.id) show(thread, c.id); else location.hash = `#/c/${c.id}`;
    list();
    if (!remembers) toast('This browser won’t save your characters. They’re gone when you close the page.');
  }
  const again = async () => { if (await sure({ title: 'Start a new chat?', text: `Your texts and pictures with ${old.name} are deleted for good. ${old.name} stays and starts from the beginning.`, yes: 'Start new chat', no: 'Keep this chat' })) { await clearChat(old.id); s.close(); show(thread, old.id); list(); } };
  const remove = async () => {
    if (!(await sure({ title: old.starter ? `Remove ${old.name} from your chats?` : `Delete ${old.name}?`, text: old.starter ? `Your whole chat with ${old.name} is deleted for good. You can always find ${old.name} again on the home page.` : `${old.name} and your whole chat are deleted from this device for good.`, yes: old.starter ? 'Remove' : `Delete ${old.name}`, no: `Keep ${old.name}` }))) return;
    await removeCharacter(old.id); s.close(); show(thread, ''); location.hash = '#/'; list(); toast(old.starter ? `${old.name} is removed` : `${old.name} is deleted`);
  };

  s = sheet({
    title: old ? `Edit ${old.name}` : shared ? `Add ${d.name}` : 'Add a character', cls: 'character', onclose: hush,
    body: h('form', { id: 'character', noValidate: true, onsubmit: (e) => { e.preventDefault(); save(); } },
      shared ? h('p', {}, `Someone shared ${d.name} with you. Check the sheet, change what you like, then save.`) : null,
      h('div', { class: 'who' }, view, h('div', { class: 'who-side' },
        h('span', { class: 'label' }, 'Picture'), h('p', { class: 'hint' }, 'A picture you add stays on this device. Only you see it.'),
        h('div', { class: 'row' }, button('Add a picture', () => file.click(), 'btn plain'), drawBtn, off), file)),
      field('name', 'Name', 'Any name you like.', { max: 40 }),
      field('personality', 'Personality', 'What they’re like, what they do, what they care about.', { rows: 4, max: 600 }),
      field('talk', 'How they talk', 'Optional. For example: short and grumpy, or fast and excited. They always write in English.', { rows: 2 }),
      field('relation', 'How you know each other', 'Optional. For example: old teammates, rivals, pen pals.', { rows: 2 }),
      field('greeting', 'First text', 'Optional. What they send you to start a new chat.', { rows: 2 }),
      field('line', 'In a few words', 'Optional. Shows under their name, like “A polite vampire with a library”.', { max: 60 }),
      h('fieldset', { id: 'looks' }, h('legend', {}, 'Looks'), h('p', { class: 'hint' }, 'Used when Inkpals draws them. Drawings follow these choices and can’t copy a picture you added.'),
        Object.entries(LOOKS).map(([k, g]) => chips(k, g, d.looks?.[k], (v) => { d.looks = { ...d.looks, [k]: v }; keep(); }))),
      h('div', { class: 'choice' }, h('span', { class: 'label' }, 'Paper colour'), tint),
      voicePart(d),
      h('div', { class: 'tick' }, made, h('label', { for: 'f-made' }, 'This is a made-up character, not a real person.')), madeErr,
      saved ? h('div', { class: 'row away' }, button('Start a new chat', again, 'link red'), button(old.starter ? `Remove ${old.name}` : `Delete ${old.name}`, remove, 'link red')) : null),
    foot: [h('button', { type: 'submit', form: 'character', class: 'btn' }, old ? 'Save changes' : 'Save character'), old ? button('Share', () => share(old), 'btn plain') : null],
  });
  preview();
}

/** The voice a character reads texts with. Hidden when the device has no voices of its own. */
function voicePart(d) {
  const box = h('fieldset', { hidden: true });
  const fill = () => {
    const have = voices(); if (!have.length || box.childNodes.length) return;
    d.voice = { uri: '', pitch: 'Normal', on: false, ...(d.voice || {}) }; box.hidden = false;
    const pick = h('select', { id: 'f-voice' }, h('option', { value: '' }, 'Pick one for me'), have.map((v) => h('option', { value: v.voiceURI }, `${v.name} (${v.lang})`))); pick.value = have.some((v) => v.voiceURI === d.voice.uri) ? d.voice.uri : '';
    const on = h('input', { type: 'checkbox', id: 'f-aloud', checked: !!d.voice.on }), test = () => speak({ id: d.id, name: d.name, looks: d.looks, voice: d.voice }, d.greeting || `Hi, I’m ${d.name || 'your new character'}.`);
    pick.onchange = () => { d.voice.uri = pick.value; test(); }; on.onchange = () => { d.voice.on = on.checked; };
    box.append(h('legend', {}, 'Voice'), h('p', { class: 'hint' }, 'Read by this device, so it works without internet and nothing is sent away.'),
      h('div', { class: 'field' }, h('label', { for: 'f-voice', class: 'label' }, 'Voice'), h('div', { class: 'row' }, pick, button('Listen', test, 'btn plain'))),
      chips('pitch', { label: 'Pitch', options: Object.keys(PITCH) }, d.voice.pitch, (v) => { d.voice.pitch = v || 'Normal'; test(); }),
      h('div', { class: 'tick' }, on, h('label', { for: 'f-aloud' }, 'Read new texts out loud')));
  };
  fill(); window.speechSynthesis?.addEventListener?.('voiceschanged', fill);
  return box;
}

async function share(c) {
  const url = `${location.origin}${location.pathname}#/new/${await toCode(c)}`;
  try { if (navigator.share && engine.isPhone) { await navigator.share({ title: `Text ${c.name} on Inkpals`, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. It has the character sheet, not your chat or your own picture.'); }
  catch { sheet({ title: `Share ${c.name}`, cls: 'small', body: [h('p', {}, 'Copy this link and send it to a friend.'), h('textarea', { class: 'copy', rows: 4, readOnly: true, 'aria-label': 'Link' }, url)] }); }
}

// ---------------------------------------------------------------- the picture sheet
function openPicture(cid) {
  const c = character(cid); if (!c) return;
  let looks = { ...(c.looks || {}) }, scene = {}, timer;
  const go = button('Draw picture', () => {
    if (!navigator.onLine) { toast('Drawing needs the internet. Texting works without it.'); return; }
    looks = cleanLooks(looks);
    if (!Object.keys(looks).length) { more.open = true; toast(`Pick some looks for ${c.name} first.`); more.scrollIntoView({ block: 'start' }); return; }
    c.looks = looks; saveCharacter(c); s.close(); askPicture(cid, looks, cleanScene(scene));
  });
  const when = h('p', { class: 'hint', role: 'status' });
  const tick = () => { const w = wait(), t = w ? `The next free drawing starts in ${time(w)}. You can press it now.` : 'Free, one drawing every 45 seconds.'; if (when.textContent !== t) when.textContent = t; };
  const more = h('details', { open: !Object.keys(cleanLooks(looks)).length }, h('summary', {}, `Change how ${c.name} looks`), h('div', {}, Object.entries(LOOKS).map(([k, g]) => chips(k, g, looks[k], (v) => { looks = { ...looks, [k]: v }; }))));
  const s = sheet({
    title: `Draw ${c.name}`, cls: 'draw',
    body: [h('p', {}, 'Pick what’s in the picture. Leave out what you don’t care about.'), Object.entries(SCENE).map(([k, g]) => chips(k, g, '', (v) => { scene = { ...scene, [k]: v }; })), more,
      h('p', { class: 'small-print' }, 'Your choices go to Pollinations, the free service that draws them. Your texts and the name don’t.')],
    foot: [go, when], onclose: () => clearInterval(timer),
  });
  tick(); timer = setInterval(tick, 500);
}

// ---------------------------------------------------------------- settings
function openSettings() {
  const about = (key, label, hint, max, rows) => {
    const el = h(rows ? 'textarea' : 'input', { id: `f-${key}`, maxLength: max, autocomplete: 'off', 'aria-describedby': `h-${key} e-${key}`, ...(rows ? { rows } : { type: 'text' }) }), err = h('p', { class: 'err', id: `e-${key}`, hidden: true });
    el.value = data.kv[key] || '';
    el.oninput = () => { const bad = formProblems({ [key]: el.value })[key]; err.textContent = bad || ''; err.hidden = !bad; el.setAttribute('aria-invalid', String(!!bad)); if (!bad) set(key, el.value.trim()); };
    return h('div', { class: 'field' }, h('label', { class: 'label', for: `f-${key}` }, label), h('p', { class: 'hint', id: `h-${key}` }, hint), el, err);
  };
  const note = h('p', { class: 'hint' }), slot = h('div'), brain = h('div', { class: 'brain-row' }, note, slot), size = engine.BRAIN.mb;
  const drop = async () => { if (await sure({ title: 'Remove the chat brain?', text: `This frees ${size} MB. Characters can’t answer until you download it again. Other apps at this web address that use the same one will need it again too.`, yes: 'Remove it' })) await engine.remove(); };
  let shown = '';
  const paint = () => {
    const { phase, mb, reason } = engine.state, here = ['saved', 'loading', 'ready'].includes(phase);
    note.textContent = here ? `It’s on this device and takes ${size} MB.` : phase === 'downloading' ? `Downloading, ${mb} of ${size} MB.` : phase === 'none' ? 'Not on this device yet.' : reason;
    const want = here || phase === 'error' ? 'remove' : phase === 'none' ? 'get' : '';
    if (want !== shown) { shown = want; slot.replaceChildren(want === 'remove' ? button('Remove', drop, 'link red') : want ? button(`Download ${size} MB`, () => { engine.start().catch(() => {}); }, 'btn plain') : ''); }
  };
  const stop = engine.onChange(paint), link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
  sheet({
    title: 'Settings', cls: 'settings', onclose: stop,
    body: [
      about('you', 'What should they call you?', 'A nickname is enough. It stays on this device.', 24),
      about('about', 'About you', 'Optional. Things they should know, like “I love volleyball and hate mornings”. It stays on this device.', 200, 2),
      h('section', {}, h('h3', {}, 'Chat brain'), h('p', {}, 'The AI that writes the answers. It runs on this device, not on a server.'), brain),
      h('section', {}, h('h3', {}, 'Your privacy'), h('p', {}, 'Your characters, chats and added pictures stay on this device. Nobody else can read them, and no one can bring them back if you erase them. Only the choices you tap for a drawing go out, to ', link('https://pollinations.ai/privacy', 'Pollinations'), '.')),
      h('section', {}, h('h3', {}, 'Good to know'), h('p', {}, 'Everyone here is made up and a computer writes their lines, so they get things wrong. Don’t rely on them for health, safety or money.'), h('p', {}, 'Inkpals is open to everyone, so there is no sexual or romantic chat, in either mood.')),
      h('section', {}, h('h3', {}, 'Made with'), h('p', {}, 'WebLLM and Llama 3.2 for texting. Built with Llama. Pollinations for drawings. The obscenity word filter. Lettering in Reggae One and Zen Maru Gothic. ', link('NOTICES.txt', 'Licences'), '.')),
      button('Erase everything', async () => { if (await sure({ title: 'Erase everything in Inkpals?', text: 'All your characters, chats and pictures are deleted from this device for good. Your other apps aren’t touched, and the downloaded chat brain stays.', yes: 'Erase everything' })) { await eraseAll(); history.replaceState(null, '', '#/'); location.reload(); } }, 'link red')],
  });
  paint();
}

// ---------------------------------------------------------------- start
bus.on('cast', list); bus.on('edit', openCharacter); bus.on('picture', openPicture);
document.getElementById('settings').onclick = openSettings;
engine.onChange((s) => { strip.hidden = s.phase !== 'downloading'; if (!strip.hidden) strip.textContent = s.mb ? `Chat brain: ${s.mb} of ${s.total} MB` : 'Chat brain: starting the download'; });
addEventListener('hashchange', route);
const fit = () => { const v = visualViewport; if (!v) return; document.documentElement.style.setProperty('--vvh', `${Math.round(v.height)}px`); app.classList.toggle('short', v.height < 470); if (v.offsetTop) scrollTo(0, 0); };
visualViewport?.addEventListener('resize', fit); visualViewport?.addEventListener('scroll', fit); fit();

await load();
buildDiscover();
route();
engine.check();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search === '?offline')) navigator.serviceWorker.register('sw.js').catch(() => {});   // ?offline: only for testing on this computer
window.inkpals = { data, engine, ready: true };

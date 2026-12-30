// Everything a visitor makes stays on their own device, in one database that belongs to Inkpals only.
// This site shares its address with other apps, so nothing outside "inkpals" is ever touched.
import { CAST } from './cast.js';

const NAME = 'inkpals', VERSION = 1, STORES = ['characters', 'messages', 'pics', 'kv'];
let db = null;
export let remembers = true;   // false when the browser won't save (some private windows)

const wrap = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

async function open() {
  try {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'kv' ? 'key' : 'id' });
    };
    db = await wrap(req);
    db.onversionchange = () => { db?.close(); db = null; };
  } catch { db = null; remembers = false; }
}
const run = async (store, mode, fn) => { if (!db) return undefined; try { return await wrap(fn(db.transaction(store, mode).objectStore(store))); } catch { if (mode === 'readwrite') remembers = false; return undefined; } };
const all = async (store) => (await run(store, 'readonly', (s) => s.getAll())) || [];
export const get = (store, id) => run(store, 'readonly', (s) => s.get(id));
export const put = (store, value) => run(store, 'readwrite', (s) => s.put(value));
export const del = (store, id) => run(store, 'readwrite', (s) => s.delete(id));

export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let last = 0;
const now = () => (last = Math.max(last + 1, Date.now()));   // never twice the same, so texts keep their order

// ---------------------------------------------------------------- what the screens read
export const data = { characters: [], messages: new Map(), kv: { you: '', about: '', nextPicAt: 0 } };
const unsaved = new Map();   // ready-made characters nobody on this device has written to yet

export async function load() {
  await open();
  const [characters, messages, kv] = await Promise.all([all('characters'), all('messages'), all('kv')]);
  for (const row of kv) data.kv[row.key] = row.value;
  data.characters = characters;
  messages.sort((a, b) => a.at - b.at);
  for (const m of messages) {
    if (m.kind === 'pic' && m.state !== 'done') m.state = 'failed';   // the page was closed while it was being drawn
    chat(m.chat).push(m); last = Math.max(last, m.at);
  }
}
export function set(key, value) { data.kv[key] = value; return put('kv', { key, value }); }

export const isSaved = (cid) => data.characters.some((c) => c.id === cid);
/** A saved character, or a ready-made one that isn't saved yet. */
export function character(cid) {
  const c = data.characters.find((x) => x.id === cid);
  if (c) return c;
  if (!unsaved.has(cid)) { const s = CAST.find((x) => x.id === cid); if (!s) return undefined; unsaved.set(cid, { ...structuredClone(s), starter: true, mode: 'chill' }); }
  return unsaved.get(cid);
}
export function saveCharacter(c) {
  const i = data.characters.findIndex((x) => x.id === c.id);
  if (i < 0) { const t = now(); c.createdAt ||= t; c.lastAt ||= t; data.characters.push(c); unsaved.delete(c.id); } else data.characters[i] = c;
  return put('characters', c);
}

export const chat = (cid) => { if (!data.messages.has(cid)) data.messages.set(cid, []); return data.messages.get(cid); };
/** The chat to show. A new one starts with the character's first text, which is only saved once you answer. */
export function openChat(cid) {
  const c = character(cid), list = chat(cid);
  if (!list.length && c?.greeting) list.push({ id: id(), chat: cid, at: now(), who: 'them', kind: 'text', text: c.greeting, set: true, mood: 'chill', unsaved: true });
  return list;
}
export function addMessage(cid, m) {
  const c = character(cid), list = chat(cid), msg = { id: id(), chat: cid, at: now(), ...m };
  for (const x of list) if (x.unsaved) { delete x.unsaved; put('messages', x); }
  list.push(msg); put('messages', msg);
  if (c) { c.lastAt = msg.at; saveCharacter(c); }
  return msg;
}
export const saveMessage = (m) => (m.unsaved ? undefined : put('messages', m));
export function removeMessage(m) { const list = chat(m.chat), i = list.indexOf(m); if (i >= 0) list.splice(i, 1); return del('messages', m.id); }
export async function clearChat(cid) { for (const m of [...chat(cid)]) await removeMessage(m); }
export async function removeCharacter(cid) {
  const c = character(cid);
  await clearChat(cid);
  if (c?.picId) await del('pics', c.picId);
  data.characters = data.characters.filter((x) => x.id !== cid); data.messages.delete(cid);
  return del('characters', cid);
}

/** Erase what Inkpals saved, and only that. */
export async function eraseAll() { for (const s of STORES) await run(s, 'readwrite', (x) => x.clear()); }

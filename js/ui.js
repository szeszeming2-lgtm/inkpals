// Small helpers shared by every screen. Text always goes in as text, never as markup.
import { get } from './store.js';
import { drawnUrl } from './pictures.js';

const ears = new Map();
export const bus = {
  on(name, fn) { if (!ears.has(name)) ears.set(name, new Set()); ears.get(name).add(fn); },
  emit(name, value) { for (const fn of ears.get(name) || []) fn(value); },
};

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (typeof v !== 'string' && k in el) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(5).filter((x) => x != null && x !== false));
  return el;
}

const ICONS = {
  back: '<path d="M15 4 7 12l8 8"/>', next: '<path d="M9 4l8 8-8 8"/>', close: '<path d="M5 5l14 14M19 5 5 19"/>', plus: '<path d="M12 4v16M4 12h16"/>',
  edit: '<path d="M4 20l1-5L16 4l4 4L9 19z M13.5 6.5l4 4"/>', picture: '<path d="M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 5"/><path d="M15.6 9.2h.01" stroke-width="3.4" stroke-linecap="round"/>',
  send: '<path d="M4 12h15M13 5l7 7-7 7"/>', settings: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><path d="M13 4.6h5v4.8h-5zM6 14.6h5v4.8H6z"/>',
};
export function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter" aria-hidden="true">${ICONS[name]}</svg>`;
  return t.content.firstChild;
}
export const iconButton = (name, label, onclick, cls = '') => h('button', { type: 'button', class: `ib ${cls}`, 'aria-label': label, title: label, onclick }, icon(name));

/** Blue pencil guide lines: what a character looks like before anyone has drawn them. */
export function guides() {
  const t = document.createElement('template');
  t.innerHTML = '<svg class="guides" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M60 14c22 0 34 16 34 36 0 24-16 42-34 42S26 74 26 50c0-20 12-36 34-36z"/><path d="M60 4v104M18 56h84M30 68h60M48 90l-3 14c-14 4-28 8-32 18M72 90l3 14c14 4 28 8 32 18"/><path d="M34 54c6-5 15-5 20 0M66 54c5-5 14-5 20 0M53 78h14"/></svg>';
  return t.content.firstChild;
}

const blobs = new Map();
/** The picture of a character, wherever it comes from, or guide lines when there is none. */
export function face(c, cls = '') {
  const box = h('span', { class: `face ${cls}` });
  const show = (src) => {
    const im = h('img', { alt: '', decoding: 'async', referrerPolicy: 'no-referrer', style: { 'object-position': c.face || '50% 25%' } });
    im.onerror = () => box.replaceChildren(guides());
    im.src = src; box.replaceChildren(im);
  };
  box.append(guides());
  if (c.picId) { if (blobs.has(c.picId)) show(blobs.get(c.picId)); else get('pics', c.picId).then((p) => { if (!p?.blob) return; blobs.set(c.picId, URL.createObjectURL(p.blob)); show(blobs.get(c.picId)); }); }
  else if (c.drawn) show(drawnUrl(c.drawn));
  else if (c.pic) show(c.pic);
  return box;
}

/** One short line about a character, for lists and covers. */
export const lineOf = (c) => c.line || (c.personality || '').split(/(?<=[.!?])\s/)[0].slice(0, 70);
/** A panel with a picture and a caption box, like a page of manga. */
export function tile(c, { href, cls = '' } = {}) {
  return h(href ? 'a' : 'div', { class: `tile ${cls}`, href, style: { '--tint': `var(--${c.tint || 'sky'})` } }, h('span', { class: 'tile-pic' }, face(c)), h('span', { class: 'cap' }, h('strong', {}, c.name), h('span', {}, lineOf(c))));
}

let count = 0;
/** A full-height sheet on phones, a page on the desk elsewhere. Escape and Close both work. */
export function sheet({ title, body, foot, cls = '', onclose }) {
  const tid = `t${++count}`, back = document.activeElement;
  const el = h('dialog', { class: `sheet ${cls}`, 'aria-labelledby': tid });
  const close = (value) => { if (el.open) { el.returnValue = value === undefined ? '' : String(value); el.close(); } };
  el.append(h('header', { class: 'sheet-top' }, h('h2', { id: tid }, title), iconButton('close', 'Close', () => close())), h('div', { class: 'sheet-body' }, body), foot ? h('footer', { class: 'sheet-foot' }, foot) : '');
  el.addEventListener('close', () => { onclose?.(el.returnValue); el.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); });
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  document.body.append(el); el.showModal();
  return { el, close };
}

/** Ask before something is gone for good. Names the thing and what happens to it. */
export function sure({ title, text, yes, no = 'Keep it' }) {
  return new Promise((ok) => {
    let answer = false;
    const s = sheet({ title, cls: 'small', body: h('p', {}, text), foot: [h('button', { type: 'button', class: 'btn danger', onclick: () => { answer = true; s.close(); } }, yes), h('button', { type: 'button', class: 'btn', autofocus: true, onclick: () => s.close() }, no)], onclose: () => ok(answer) });
  });
}

let gone;
export function toast(text) {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status' }); document.body.append(el); }
  // Dialogs sit above the page, so the note has to move into the open one.
  const top = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (el.parentNode !== top) top.append(el);
  el.textContent = text; el.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => el.classList.remove('on'), 2600);
}

/** Choices that are pencilled until picked, then inked. */
export function chips(key, group, value, onchange) {
  const lid = `t${++count}`, picked = new Set(group.many ? value || [] : value ? [value] : []);
  const row = h('div', { class: 'chips', role: 'group', 'aria-labelledby': lid, 'data-group': key });
  for (const o of group.options) {
    const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(picked.has(o)) }, o[0].toUpperCase() + o.slice(1));
    b.onclick = () => {
      if (picked.has(o)) picked.delete(o);
      else { if (!group.many) picked.clear(); else if (picked.size >= group.many) { toast(`Up to ${group.many} extras. Tap one to take it off first.`); return; } picked.add(o); }
      [...row.children].forEach((el, i) => el.setAttribute('aria-pressed', String(picked.has(group.options[i]))));
      onchange(group.many ? [...picked] : [...picked][0] || '');
    };
    row.append(b);
  }
  return h('div', { class: 'choice' }, h('span', { class: 'label', id: lid }, group.label), row);
}

export const time = (ms) => `${Math.max(1, Math.ceil(ms / 1000))} s`;

// Speech balloons, drawn like a manga page. Characters are inked; what isn't finished yet is blue pencil.
const NS = 'http://www.w3.org/2000/svg';
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function seedOf(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

const n = (v) => Math.round(v * 10) / 10;
/** A closed smooth line through points. */
function smooth(p) {
  const L = p.length; let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < L; i++) { const a = p[(i - 1 + L) % L], b = p[i], c = p[(i + 1) % L], e = p[(i + 2) % L]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  return d + 'Z';
}
const sharp = (p) => 'M' + p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z';

/** Points on a rounded box. Small balloons are rounder, big ones boxier, so text always fits. */
function ring(w, h, count, off) {
  const e = Math.max(3.4, Math.min(6.5, 2.8 + h / 38)), out = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = off(i, t);
    out.push([w / 2 + Math.sign(c) * Math.abs(c) ** (2 / e) * (w / 2 + k), h / 2 + Math.sign(s) * Math.abs(s) ** (2 / e) * (h / 2 + k)]);
  }
  return out;
}

/** kind: 'ink' calm balloon, 'tense' angular, 'shout' burst, 'pencil' not finished yet */
export function shape(w, h, { kind = 'ink', seed = 1, tail = true } = {}) {
  const r = rng(seed), wob = [r() * 6, r() * 6, r() * 6];
  const drift = (t, a) => a * (Math.sin(t * 2 + wob[0]) * 0.6 + Math.sin(t * 3 + wob[1]) * 0.4);
  const T = [18 + r() * 5, 36 + r() * 6, 7 + r() * 4, h + 11 + r() * 3];   // tail: two roots and a tip, bottom left
  if (kind === 'shout') {
    const count = Math.max(22, Math.round((w + h) / 11)) * 2, p = ring(w, h, count, (i) => (i % 2 ? 1 : 7 + r() * 7));
    return { paths: [{ d: sharp(p), fill: 'paper', line: 2.4, sharp: true }] };
  }
  if (kind === 'tense') {
    const p = ring(w, h, Math.max(14, Math.round((w + h) / 22)), () => -0.5 + r() * 3.4), out = [{ d: sharp(p), fill: 'paper', line: 2.6, sharp: true }];
    if (tail) out.push({ d: `M${n(T[0])} ${n(h - 3)}L${n(T[2] - 2)} ${n(T[3] + 1)}L${n(T[1])} ${n(h - 3)}`, fill: 'paper', line: 2.6, sharp: true, open: true });
    return { paths: out };
  }
  if (kind === 'pencil') {
    const a = ring(w, h, 28, (i, t) => drift(t, 1.6)), b = ring(w, h, 28, (i, t) => 1 + drift(t + 1.4, 2.2));
    return { paths: [{ d: smooth(a), pencil: 1.6 }, { d: smooth(b), pencil: 1 }] };
  }
  // Two outlines that don't quite agree make a line that swells and thins, like a real pen.
  const outer = ring(w, h, 32, (i, t) => 1.5 + Math.abs(drift(t, 1.5))), inner = ring(w, h, 32, () => 0), out = [{ d: smooth(outer), fill: 'ink' }];
  if (tail) out.push({ d: `M${n(T[0] - 2)} ${n(h - 4)}Q${n(T[0] - 1)} ${n(h + 5)} ${n(T[2] - 2)} ${n(T[3] + 1.5)}Q${n(T[1] - 6)} ${n(h + 7)} ${n(T[1] + 2)} ${n(h - 4)}Z`, fill: 'ink' });
  out.push({ d: smooth(inner), fill: 'paper' });
  if (tail) out.push({ d: `M${n(T[0])} ${n(h - 6)}Q${n(T[0] + 1)} ${n(h + 4)} ${n(T[2] + 2.4)} ${n(T[3] - 1.6)}Q${n(T[1] - 8)} ${n(h + 4.6)} ${n(T[1] - 0.4)} ${n(h - 6)}Z`, fill: 'paper' });
  return { paths: out };
}

/** Draw (or redraw) the balloon behind an element. */
export function paint(svg, w, h, opts) {
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
  svg.replaceChildren(...shape(w, h, opts).paths.map((p) => {
    const el = document.createElementNS(NS, 'path'); el.setAttribute('d', p.d);
    el.setAttribute('class', p.pencil ? 'b-pencil' : p.fill === 'ink' ? 'b-ink' : p.line ? 'b-line' : 'b-paper');
    if (p.line || p.pencil) el.setAttribute('stroke-width', p.line || p.pencil);
    if (p.sharp) { el.setAttribute('stroke-linejoin', 'miter'); el.setAttribute('stroke-miterlimit', '8'); }
    return el;
  }));
}

const watch = new ResizeObserver((list) => { for (const e of list) redraw(e.target); });
const wanted = new WeakMap();
function redraw(el) { const o = wanted.get(el); if (!o) return; const w = el.offsetWidth, h = el.offsetHeight; if (w && h) paint(o.svg, w, h, o.opts); }
/** Give an element a balloon that follows its size (fonts loading, rotation, bigger text). */
export function balloon(el, opts) {
  let svg = el.querySelector(':scope > svg.balloon');
  if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'balloon'); svg.setAttribute('aria-hidden', 'true'); el.prepend(svg); }
  wanted.set(el, { svg, opts }); watch.observe(el); redraw(el);
}

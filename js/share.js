// Sharing a character is a link that carries the whole character sheet. Nothing is uploaded anywhere: the part
// after the # in a web address never leaves the browser. Chats and added pictures are never part of it.
import { cleanDrawing, cleanLooks } from './pictures.js';

const TEXT = { n: ['name', 40], l: ['line', 60], p: ['personality', 600], t: ['talk', 200], r: ['relation', 200], g: ['greeting', 200] };
const TINTS = ['sky', 'rose', 'marigold', 'leaf', 'peach', 'stone'];
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

export async function toCode(c) {
  const o = {};
  for (const [k, [field, max]] of Object.entries(TEXT)) if (c[field]) o[k] = String(c[field]).slice(0, max);
  o.k = cleanLooks(c.looks); o.c = c.tint; if (c.drawn) o.d = cleanDrawing(c.drawn);
  const raw = new TextEncoder().encode(JSON.stringify(o));
  try { return '1' + b64(await pipe(raw, new CompressionStream('deflate-raw'))); } catch { return '0' + b64(raw); }
}

/** Reads a link someone made. It can say anything, so only known fields come through, cut to size and as plain text. */
export async function fromCode(code) {
  try {
    if (code.length > 9000) return null;
    let u8 = un64(code.slice(1));
    if (code[0] === '1') u8 = await pipe(u8, new DecompressionStream('deflate-raw'));
    if (u8.length > 20000) return null;
    const o = JSON.parse(new TextDecoder().decode(u8)), out = {};
    for (const [k, [field, max]] of Object.entries(TEXT)) if (typeof o[k] === 'string') out[field] = o[k].replace(/\s+/g, ' ').trim().slice(0, max);
    if (!out.name) return null;
    out.looks = cleanLooks(o.k); out.tint = TINTS.includes(o.c) ? o.c : 'sky';
    if (o.d) out.drawn = cleanDrawing(o.d);
    return out;
  } catch { return null; }
}

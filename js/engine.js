// The chat AI. It runs inside the visitor's own browser, on their graphics chip, through WebLLM
// (Apache-2.0, by the MLC team). One download, then no limits, no account and no internet needed.
const LIB = new URL('../vendor/web-llm-0.2.87.js', import.meta.url).href;

// Qwen3 1.7B (984 MB) was tried side by side with this one: bigger, but flatter, and it kept repeating itself.
export const BRAIN = { id: 'Llama-3.2-1B-Instruct', mb: 705, ctx: 2048, budget: 3000, warmth: 0.7 };

/** phase: checking, unsupported, none, saved, downloading, loading, ready, error */
export const state = { phase: 'checking', mb: 0, total: BRAIN.mb, reason: '', f16: null };
const ears = new Set();
export const onChange = (fn) => { ears.add(fn); return () => ears.delete(fn); };
function say(patch) { Object.assign(state, patch); for (const fn of ears) fn(state); }

const ua = navigator.userAgent;
export const isPhone = /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
const isApple = /iPhone|iPad|iPod/.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));

let lib = null, engine = null, loading = null;

// If a phone runs out of memory while the brain starts, the browser kills the whole page. This note is still
// there afterwards, so the next visit asks first instead of crashing again and again.
const MARK = 'inkpals-starting';
const mark = (on) => { try { if (on) localStorage.setItem(MARK, '1'); else localStorage.removeItem(MARK); } catch {} };
const marked = () => { try { return !!localStorage.getItem(MARK); } catch { return false; } };
addEventListener('pagehide', () => mark(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) mark(false); });
const modelId = () => `${BRAIN.id}-${state.f16 === false ? 'q4f32_1' : 'q4f16_1'}-MLC`;

async function adapter() {
  if (self.__inkpalsFake) return self.__inkpalsFake.gpu;   // set by the tests only
  if (!('gpu' in navigator)) return null;
  try { return (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })) || (await navigator.gpu.requestAdapter()); } catch { return null; }
}
async function library() { return (lib ||= self.__inkpalsFake ? self.__inkpalsFake.lib : await import(LIB)); }

/** Look at the device without downloading anything. */
export async function check() {
  const a = await adapter();
  if (!a) {
    say({ phase: 'unsupported', reason: isApple ? 'This iPhone or iPad doesn’t let websites use its graphics chip yet. Update to iOS 26 or newer, then open Inkpals in Safari again.' : 'This browser doesn’t let websites use the graphics chip. Open Inkpals in a current Chrome or Edge.' });
    return state;
  }
  state.f16 = !!a.features?.has('shader-f16');
  const here = await isSaved(), died = marked(); mark(false);
  say(!here ? { phase: 'none', reason: '' } : died ? { phase: 'error', reason: explain('out of memory') } : { phase: 'saved', reason: '' });
  return state;
}

/** Is the whole model already on this device? Reads WebLLM's own cache, so the big library stays unloaded. */
export async function isSaved() {
  if (self.__inkpalsFake) return !!self.__inkpalsFake.saved?.includes(BRAIN.id);
  try {
    if (!(await caches.has('webllm/model'))) return false;
    const c = await caches.open('webllm/model'), mark = `/${modelId()}/`;
    const have = new Set((await c.keys()).map((r) => r.url).filter((u) => u.includes(mark)));
    const index = [...have].find((u) => /(tensor|ndarray)-cache\.json$/.test(u));
    if (!index) return false;
    const parts = (await (await c.match(index)).json()).records.map((r) => r.dataPath);
    return parts.length > 0 && parts.every((p) => [...have].some((u) => u.endsWith('/' + p)));
  } catch { return false; }
}

const LOST = /not loaded|reload\(model\)|ModelNotLoaded|device (?:was |is |has been )?lost|GPUDevice|Instance reference|disposed|destroyed/i;
function explain(e) {
  const m = String(e?.message || e);
  if (/quota|storage/i.test(m)) return 'There isn’t enough free space on this device. Free up about 1 GB, then try again.';
  if (/out of memory|OOM|allocat|buffer size|device lost/i.test(m)) return isPhone ? 'This phone ran out of memory for the chat brain. Close other tabs and apps, then try again.' : 'This computer ran out of graphics memory. Close other tabs and apps, then try again.';
  if (/fetch|network|load failed|cache\.add|offline/i.test(m)) return 'The download stopped. Check the internet and try again. It carries on from where it was.';
  if (LOST.test(m) || /adapter|WebGPU/i.test(m)) return 'The browser took the graphics chip away. Reload the page to get it back.';
  return 'The chat brain didn’t start. Reload the page and try again.';
}

/** Download (when needed) and start the brain. Safe to call twice. */
export async function start() {
  if (engine) { if (state.phase !== 'ready') say({ phase: 'ready', reason: '' }); return engine; }
  if (loading) return loading;
  const s = BRAIN; let awake = null;
  loading = (async () => {
    const had = await isSaved();
    say({ phase: had ? 'loading' : 'downloading', mb: 0, reason: '' });
    if (!had) try { awake = await navigator.wakeLock?.request('screen'); } catch {}   // a phone that locks stops the download
    const w = await library(); let starting = had; if (had) mark(true);
    const initProgressCallback = (r) => {
      const part = Math.min(1, r.progress || 0), fetching = /fetch/i.test(r.text || '') && !had;
      if (fetching && part < 1) say({ phase: 'downloading', mb: Math.min(s.mb, Math.round(part * s.mb)) });
      else { if (!starting) { starting = true; mark(!document.hidden); } if (state.phase !== 'loading') say({ phase: 'loading', mb: s.mb }); }
    };
    engine = await w.CreateMLCEngine(modelId(), { initProgressCallback }, { context_window_size: s.ctx });
    try { await navigator.storage?.persist?.(); } catch {}
    say({ phase: 'ready', mb: s.mb, reason: '' });
    return engine;
  })();
  try { return await loading; }
  catch (e) { engine = null; console.warn('Inkpals brain:', e); say({ phase: 'error', reason: explain(e) }); throw e; }
  finally { loading = null; mark(false); awake?.release?.().catch(() => {}); }
}

/** One full answer as raw text. Never shown directly: brain.js checks it first. */
export async function ask(messages, why = '') {
  // Second try: bolder when the first answer was a copy of an old one, calmer when it broke a rule.
  const shift = !why ? 0 : why === 'repeat' || why === 'loop' ? 0.3 : -0.2;
  const go = async () => {
    const e = await start();
    const r = await e.chat.completions.create({
      messages, stream: false, max_tokens: 110, temperature: BRAIN.warmth + shift, top_p: 0.9, frequency_penalty: 0.25, presence_penalty: 0.25,
    });
    return r.choices?.[0]?.message?.content || '';
  };
  try { return await go(); }
  catch (e) {
    if (/context window|prompt tokens/i.test(String(e?.message || e))) { e.tooLong = true; throw e; }   // brain.js shortens the chat and asks again
    // Phones take the graphics chip back while the page is in the background. Load again, once.
    const broken = engine; engine = null;   // whatever went wrong, the next try starts it fresh
    if (!LOST.test(String(e?.message || e))) { broken?.unload?.().catch?.(() => {}); if (state.phase !== 'error') say({ phase: 'error', reason: explain(e) }); throw e; }
    return go();
  }
}

export async function remove() {
  try { await engine?.unload(); } catch {}
  engine = null;
  const w = await library();
  await w.deleteModelAllInfoInCache(modelId());
  say({ phase: 'none', mb: 0, reason: '' });
}

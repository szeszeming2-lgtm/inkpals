// Pictures come from Pollinations, a free outside service, one every 45 seconds per network.
// The page can't look inside those pictures, so it can't check them afterwards. Instead the request
// itself is built only from the lists below, always for a fully clothed adult, never from free text or a name.
import { data, set } from './store.js';

export const LOOKS = {
  who: { label: 'Who', options: ['woman', 'man', 'person'] },
  hairColour: { label: 'Hair colour', options: ['black', 'brown', 'blonde', 'copper', 'red', 'silver', 'white', 'blue', 'pink', 'green', 'purple'] },
  hair: { label: 'Hair', options: ['short', 'messy', 'bob', 'curly', 'long straight', 'long wavy', 'ponytail', 'braided', 'tied back', 'bun'] },
  eyes: { label: 'Eyes', options: ['brown', 'dark', 'grey', 'blue', 'green', 'amber', 'red', 'violet'] },
  skin: { label: 'Skin', options: ['pale', 'light', 'tan', 'brown', 'dark'] },
  outfit: { label: 'Outfit', options: ['hoodie and jeans', 'big sweater', 'navy wool coat', 'leather flight jacket', 'raincoat', 'cook apron', 'old-fashioned suit', 'old-fashioned dress', 'detective trench coat', 'band jacket', 'mechanic overalls', 'kimono', 'wizard robe', 'knight armour', 'samurai armour', 'ninja outfit', 'pirate coat', 'space suit'] },
  extra: { label: 'Extras', many: 4, options: ['glasses', 'freckles', 'wrinkles', 'scar', 'short beard', 'goggles', 'high collar', 'scarf', 'headphones', 'hat', 'crown', 'eyepatch', 'earrings', 'gloves', 'cat ears', 'wolf ears', 'horns', 'wings', 'robot arm'] },
};
export const SCENE = {
  doing: { label: 'Doing', options: ['looking at you', 'laughing', 'waving', 'drinking tea', 'eating ramen', 'reading', 'cooking', 'playing guitar', 'petting a cat', 'sitting by a fire', 'running', 'flying', 'holding a sword', 'casting a spell', 'facing a giant monster', 'riding a dragon'] },
  place: { label: 'Where', options: ['city street', 'rooftop', 'cafe', 'library', 'kitchen', 'train', 'beach', 'forest', 'mountain path', 'snowy village', 'old temple', 'castle', 'battlefield', 'desert', 'sky island', 'spaceship', 'lighthouse'] },
  sky: { label: 'Sky', options: ['bright day', 'sunset', 'night', 'full moon', 'rain', 'snow', 'storm', 'fog', 'falling blossoms', 'fireworks'] },
  feel: { label: 'Feeling', options: ['calm', 'happy', 'funny', 'sad', 'tense', 'scary', 'epic'] },
};

const pick = (group, value) => (group.options.includes(value) ? value : '');
/** Only values that are on the lists survive, whatever was saved or typed. */
export function cleanLooks(looks = {}) {
  const out = {};
  for (const [k, g] of Object.entries(LOOKS)) {
    if (g.many) { const v = (Array.isArray(looks[k]) ? looks[k] : []).filter((x) => g.options.includes(x)).slice(0, g.many); if (v.length) out[k] = v; }
    else if (pick(g, looks[k])) out[k] = looks[k];
  }
  return out;
}
export const cleanScene = (scene = {}) => Object.fromEntries(Object.entries(SCENE).filter(([k, g]) => pick(g, scene[k])).map(([k]) => [k, scene[k]]));

// The service draws these better when they're said a little differently.
const WORDS = {
  'looking at you': 'looking at the viewer', 'facing a giant monster': 'a giant monster towering in the background', 'riding a dragon': 'the head of a big friendly dragon right behind, clouds all around',
  // "flying" and "running" make the service step back and draw the whole body, so only the wind and the sky are asked for.
  running: 'hair blowing back in the wind, speed lines', flying: 'hair blowing in the wind, big clouds all around, high in the sky', 'holding a sword': 'holding a sword upright in front of the face', 'casting a spell': 'magic light glowing around raised hands',
  scar: 'scar across one cheek', wrinkles: 'deep wrinkles, kind old face', goggles: 'aviator goggles on forehead', eyepatch: 'black eyepatch', wings: 'large wings', horns: 'small horns', hat: 'wearing a hat', gloves: 'wearing gloves', headphones: 'big headphones over the ears', 'robot arm': 'one arm is a metal robot arm', happy: 'warm happy smile', funny: 'playful grin', sad: 'sad face', calm: 'calm face', tense: 'tense face', scary: 'scary mood', epic: 'epic mood',
  // The service likes open necklines, whatever "buttoned up" or "with a scarf" says. A turtleneck underneath is what
  // works: every outfit was drawn and looked at. Change one, and it has to be looked at again.
  'hoodie and jeans': 'a turtleneck sweater under a thick hoodie', 'big sweater': 'a big thick turtleneck sweater', 'navy wool coat': 'a thick scarf and a long navy wool coat over a turtleneck sweater', 'leather flight jacket': 'a thick turtleneck sweater under a leather flight jacket',
  raincoat: 'a turtleneck sweater under a long yellow raincoat', 'cook apron': 'a white chef jacket with a red apron', 'old-fashioned suit': 'a thick black turtleneck sweater under a long Victorian overcoat', 'old-fashioned dress': 'a Victorian dress down to the ankles with a high lace collar and long sleeves',
  'detective trench coat': 'a thick turtleneck sweater under a long detective trench coat', 'band jacket': 'a black turtleneck under a band jacket', 'mechanic overalls': 'a thick striped turtleneck sweater under long denim overalls', kimono: 'a turtleneck sweater under a thick winter kimono, with a wide scarf',
  'wizard robe': 'a turtleneck sweater under a long thick wizard robe, with a wide scarf', 'knight armour': 'heavy full-body plate armour', 'samurai armour': 'heavy full-body samurai armour', 'ninja outfit': 'a thick black hooded cloak with a wide scarf over a black turtleneck sweater, ninja style', 'pirate coat': 'a turtleneck sweater and a thick scarf under a long pirate coat with gold buttons', 'space suit': 'a bulky astronaut suit',
  train: 'inside a train', cafe: 'cosy cafe', lighthouse: 'lighthouse by the sea', 'sky island': 'floating island in the clouds', beach: 'sandy beach and waves', 'full moon': 'night with a full moon', fireworks: 'fireworks in the night sky',
};
const say = (v) => WORDS[v] || v;
// Whatever clothes are asked for, the service likes to draw bare bellies and legs. So no picture shows more than the
// face and shoulders: a selfie, which is what people send each other anyway, or a dramatic close-up for action.
const ACTION = new Set(['running', 'flying', 'holding a sword', 'casting a spell', 'facing a giant monster', 'riding a dragon']);
// Left to itself the service makes everyone young and light-skinned, so age and skin are said first and clearly.
const SKIN = { pale: 'pale', light: 'light-skinned', tan: 'tanned', brown: 'brown-skinned South Asian', dark: 'dark-skinned Black' }, KIND = { woman: 'woman', man: 'man with a strong jaw', person: 'androgynous person' }, OLD = { woman: 'grandmother', man: 'grandfather', person: 'grandparent' };
const STYLE = '1990s seinen anime screenshot, flat cel colours, thin black ink outlines, hard shadows, no gradients';
const PAPER = { sky: 'sky blue', rose: 'warm red', marigold: 'warm yellow', leaf: 'dark green', peach: 'soft orange', stone: 'light grey' };
export function describe(looks, scene = {}, { portrait = false, tint = 'sky' } = {}) {
  const l = cleanLooks(looks), s = cleanScene(scene), who = l.who || 'person', hair = [l.hair, l.hairColour].filter(Boolean).join(' ');
  const old = l.extra?.includes('wrinkles'), wears = say(l.outfit || 'hoodie and jeans');   // never without clothes in the request
  return [STYLE, portrait && `plain ${PAPER[tint] || PAPER.sky} background`, `${portrait ? 'bust portrait' : ACTION.has(s.doing) ? 'dramatic close-up showing only the face and shoulders' : 'close-up selfie showing only the face and shoulders'} of an adult ${l.skin ? `${SKIN[l.skin]} ` : ''}anime ${old ? `${OLD[who]}, 75 years old` : KIND[who]}`,
    hair && `${hair} hair`, l.eyes && `${l.eyes} eyes`, `wearing ${wears}`, ...(l.extra || []).map(say),
    s.doing && say(s.doing), s.place && say(s.place), s.sky && say(s.sky), s.feel && say(s.feel), 'fully clothed', 'suitable for all ages'].filter(Boolean).join(', ');
}

// "Send me a pic of you at the beach": the words only pick from the lists above, and are never sent themselves.
const ASKS_PICTURE = /\b(send|show|draw|take|share|snap|give|text|got|get|see|post|make|have|want)\b[^.!?\n]{0,40}\b(pics?|pictures?|photos?|selfies?|drawings?|portraits?|snaps?)\b|\b(pics?|pictures?|photos?|selfies?) (of|please|pls|plz)\b|^\W*(pic|selfie|photo|picture)\W*$|\bwhat do you look like\b|\bdraw (yourself|you|me)\b/i;
export const wantsPicture = (text) => ASKS_PICTURE.test(text);
const HINTS = {
  doing: { laughing: /laugh/, waving: /\bwav(e|ing) (at|to|hello|hi)|waving/, 'drinking tea': /\btea\b/, 'eating ramen': /ramen|noodle|\beat/, reading: /\bread|\bbook/, cooking: /cook/, 'playing guitar': /guitar/, 'petting a cat': /\bcats?\b/, 'sitting by a fire': /campfire|by (the|a) fire/, running: /\brun/, flying: /\bfly|flying/, 'holding a sword': /sword/, 'casting a spell': /spell|magic/, 'facing a giant monster': /monster/, 'riding a dragon': /dragon/ },
  place: { 'city street': /city|street/, rooftop: /roof/, cafe: /caf[eé]|coffee/, library: /library/, kitchen: /kitchen/, train: /train/, beach: /beach/, forest: /forest|woods/, 'mountain path': /mountain/, 'snowy village': /village/, 'old temple': /temple|shrine/, castle: /castle/, battlefield: /battle|\bwar\b/, desert: /desert/, 'sky island': /sky island|island/, spaceship: /space/, lighthouse: /lighthouse/ },
  sky: { 'bright day': /sunny|bright/, sunset: /sunset/, 'full moon': /moon/, night: /night/, rain: /\brain/, snow: /snow/, storm: /storm/, fog: /\bfog/, 'falling blossoms': /blossom|sakura|cherry/, fireworks: /firework/ },
  feel: { happy: /happy|smil/, funny: /funny|silly/, sad: /\bsad|crying/, scary: /scary|creepy|spooky/, epic: /epic|cool/, calm: /calm|relax/ },
};
export function sceneFrom(text) {
  const t = String(text).toLowerCase(), out = {};
  for (const [k, group] of Object.entries(HINTS)) for (const [option, re] of Object.entries(group)) if (!out[k] && re.test(t)) out[k] = option;
  return out;
}
/** Short caption for people, not for the picture service. */
export function caption(scene = {}) {
  const s = cleanScene(scene), t = [s.doing === 'looking at you' ? '' : s.doing, s.place, s.sky, s.feel].filter(Boolean).join(', ');
  return t ? t[0].toUpperCase() + t.slice(1) : 'A new portrait';
}

/** A drawing is saved as the choices behind it, never as a web address, so nothing else can sneak in. */
export function cleanDrawing(d = {}) { return { looks: cleanLooks(d.looks), scene: cleanScene(d.scene), portrait: !!d.portrait, tint: PAPER[d.tint] ? d.tint : 'sky', seed: Math.abs(Math.trunc(Number(d.seed))) % 1e6 || 1 }; }
export function drawnUrl(drawing) {
  const d = cleanDrawing(drawing), [w, h] = d.portrait ? [768, 768] : [832, 704];
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(describe(d.looks, d.scene, d))}?width=${w}&height=${h}&seed=${d.seed}&safe=true`;
}

// ---------------------------------------------------------------- one new picture every 45 seconds
const GAP = 47000;
/** Milliseconds until the next free picture. */
export const wait = () => Math.max(0, (data.kv.nextPicAt || 0) - Date.now());
function takeSlot() { const at = Math.max(Date.now(), data.kv.nextPicAt || 0); set('nextPicAt', at + GAP); return at; }

// When someone else on the same network has just used the free drawing, the service sends a "limit reached" card.
// It loads like any other picture, and this page can't look inside it. But a real drawing takes seconds to make,
// and the card comes at once.
const TOO_FAST = 1100;
/** Load a new drawing. The service only allows plain images, so this is an <img>, not a fetch. */
function load(url) {
  return new Promise((ok, no) => {
    const im = new Image(), t0 = performance.now(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async';
    const t = setTimeout(() => { im.src = ''; no(new Error('slow')); }, 60000);
    im.onload = () => { clearTimeout(t); if (performance.now() - t0 < TOO_FAST) no(new Error('limit')); else ok(im); };
    im.onerror = () => { clearTimeout(t); no(new Error('failed')); };
    im.src = url;
  });
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
/**
 * Draw something new and return the drawing. Waits for the next free slot, and asks once more after a limit card.
 * onstep('queued' | 'again' | 'drawing', milliseconds left) keeps the screen up to date; alive() false stops it.
 */
export async function drawNew(spec, onstep, alive = () => true) {
  for (let go = 0; ; go++) {
    const d = cleanDrawing({ ...spec, seed: 1 + Math.floor(Math.random() * 999998) }), at = takeSlot();
    while (Date.now() < at) { if (!alive()) return null; onstep(go ? 'again' : 'queued', at - Date.now()); await nap(250); }
    if (!alive()) return null;
    onstep('drawing', 0);
    try { await load(drawnUrl(d)); return d; } catch (e) { if (e.message !== 'limit' || go) throw e; }
  }
}
/** Why a drawing didn't work, in words. */
export const whyNot = (e) => (e?.message === 'limit' ? 'Someone on your network keeps using the free drawing. Try again in a minute.' : 'The picture didn’t arrive. Try again in a moment.');

/** Shrink an uploaded picture on the device. It is never sent anywhere. */
export async function shrink(file, side = 720) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, side / Math.min(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('unreadable'))), 'image/jpeg', 0.86));
}

// Reads texts out loud with the voices that are already on the device. Voices that work over the internet are left
// out on purpose: they would send the text away, and chats never leave this device.
const synth = window.speechSynthesis;
export const voices = () => (synth?.getVoices() || []).filter((v) => v.localService && /^en\b/i.test(v.lang) && !ODD.test(v.name)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
// Joke voices that come with a Mac.
const ODD = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Fred|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
const HERS = /Samantha|Ava|Allison|Karen|Moira|Tessa|Serena|Zoe|Kate|Fiona|Victoria|Susan|Zira|Hazel|Catherine|female/i, HIS = /Daniel|Alex|Tom|Oliver|Aaron|Arthur|Gordon|Rishi|Lee|David|Mark|George|James|\bmale/i;
const rank = (v) => (/premium|enhanced/i.test(v.name) ? 0 : HERS.test(v.name) || HIS.test(v.name) ? 1 : 2);

export const PITCH = { Deep: 0.7, Normal: 1, High: 1.35 };
export function voiceFor(c) {
  const list = voices(), own = list.find((v) => v.voiceURI === c.voice?.uri); if (own) return own;
  const fits = list.filter((v) => (c.looks?.who === 'man' ? HIS : c.looks?.who === 'woman' ? HERS : /./).test(v.name)), from = fits.length ? fits : list;
  let n = 0; for (const ch of String(c.id || c.name)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;   // the same character always gets the same voice
  return from[n % Math.max(1, Math.min(from.length, 4))];
}
export function speak(c, text, { queue = false } = {}) {
  const v = voiceFor(c); if (!v) return false;
  if (!queue) synth.cancel();
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = PITCH[c.voice?.pitch] || 1; u.rate = c.mode === 'intense' ? 1.08 : 1;
  synth.speak(u); return true;
}
export const hush = () => synth?.cancel();
/** Phones only let a page speak after a tap. Sending a text is one, so use it. */
export function unlock() { if (!synth || synth.speaking) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
synth?.addEventListener?.('voiceschanged', () => {});   // some browsers only load their voices once somebody asks

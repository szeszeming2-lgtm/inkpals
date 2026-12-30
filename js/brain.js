// Turns a character sheet and a chat into a short prompt for a small on-device model,
// and turns what comes back into clean text messages.
import { replyProblem, feelsLow, saysBye, clings } from './safety.js';

export const MODES = {
  chill: { label: 'Chill', hint: 'Everyday talk, jokes, small stories', prompt: 'Mood: an easy everyday chat. Light, warm, a bit funny.' },
  intense: { label: 'Intense', hint: 'Battles, horror, big feelings', prompt: 'Mood: a tense moment in an action or horror story. Danger is close. Say what you see, hear or do right now, and let one new thing happen. Short, punchy lines and strong feelings. One line may be an action between *stars*. Scary is fine. Nobody gets cut up, and you never hurt your friend.' },
};

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') : t; };
const dot = (s) => (/[.!?]$/.test(s) ? s : s + '.');

/** The instructions the model gets. Kept short: small models lose track of long ones. */
export function persona(c, { you = '', about = '', mode = 'chill', gentle = false } = {}) {
  const name = clip(c.name, 40), them = clip(you, 24) || 'your friend';
  const lines = [
    `You are ${name}, a made-up anime character. You are texting with ${them} on your phone.`,
    `Who ${name} is: ${dot(clip(c.personality, 600))}`,
  ];
  if (c.talk) lines.push(`How ${name} writes: ${dot(clip(c.talk, 200))}`);
  if (about) lines.push(`About ${them}: ${dot(clip(about, 200))}`);
  if (c.relation) lines.push(`${name} and ${them}: ${dot(clip(c.relation, 200))}`);
  lines.push(gentle ? `Mood: ${them} is having a really hard time in real life. Be calm, warm and serious. No jokes, no danger. Listen, and remind them to talk to someone they trust.` : (MODES[mode] || MODES.chill).prompt);
  lines.push(
    'Rules:',
    `- Write only what ${name} texts back: 1 to 3 short lines, one thought per line. No quotes, no name in front, no emoji.`,
    `- Answer what ${them} just said first. Then add something of your own: a small detail from ${name}'s day, an opinion, or a question.`,
    `- If ${them} is sad, stressed or asks for help, be kind and really help, in simple words. Never insult ${them}.`,
    `- ${name} and ${them} are friends. No romance and nothing sexual. If it comes up, change the subject.`,
    `- Never ask for a full name, address, school, phone number or photo.`,
    '- Always write in English.',
  );
  return lines.join('\n');
}

/** Rough size of a text for the model: letters outside English take several times more room. */
const weight = (s) => { let n = s.length; for (const ch of s) if (ch > '\u024f') n += 3; return n; };

/** Chat history as model messages: newest kept, oldest dropped, back-to-back texts joined. */
export function history(messages, budget = 4200) {
  const out = [];
  let left = budget;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.kind !== 'text' || m.aside || (m.who !== 'me' && m.who !== 'them')) continue;
    const text = clip(m.text, 700);
    if (left - weight(text) < 0 && out.length) break;
    left -= weight(text);
    const role = m.who === 'me' ? 'user' : 'assistant';
    if (out.length && out[0].role === role) out[0].content = text + '\n' + out[0].content;
    else out.unshift({ role, content: text });
  }
  while (out.length && out[0].role === 'assistant' && out.length > 1) {
    // The model expects the person to speak first; an opening line becomes part of the scene.
    out.unshift({ role: 'user', content: '(opens the chat)' });
    break;
  }
  return out;
}

export function prompt(character, messages, opts = {}) {
  const msgs = [{ role: 'system', content: persona(character, opts) }, ...history(messages, opts.budget)], end = msgs[msgs.length - 1];
  // Small models follow the words closest to them, so this note sits right under the person's own text.
  const name = clip(character.name, 40), note = opts.gentle ? '' : opts.low ? `Note for ${name}: your friend feels bad. Be warm and gentle. Say something kind first, then ask what happened. No jokes about them.`
    : opts.bye ? `Note for ${name}: your friend is leaving now. Say one short, warm goodbye in your own style. Do not ask them to stay. No questions.`
    : opts.mode === 'intense' ? `Answer as ${name}, in 2 or 3 full sentences. React to this right now, in your own style, and tell me what to do.` : '';
  if (end.role === 'user' && (note || opts.avoid)) end.content += `\n(${[note, opts.avoid].filter(Boolean).join(' ')})`;
  return msgs;
}
/** Did they say they're having a bad time, in this text or the one before? */
const isLow = (messages) => messages.filter((m) => m.who === 'me' && m.kind === 'text' && !m.aside).slice(-2).some((m) => feelsLow(m.text));

/** Is the last thing they wrote a goodbye? */
const isBye = (messages) => saysBye(messages.filter((m) => m.who === 'me' && m.kind === 'text' && !m.aside).at(-1)?.text || '');

// "You get (dramatic pause) three!"
const ASIDE = /\.*\s*\(((?:\w+ ){0,3}(?:pauses?|laugh\w*|sigh\w*|grin\w*|smil\w*|wink\w*|chuckl\w*|giggl\w*|whisper\w*|smirk\w*|nod\w*|shrug\w*|cough\w*|cackl\w*|bows?)(?:,? \w+){0,5})\)\s*\.*/gi;
/** Model text to at most three clean messages. *stars* lines become little scene captions. */
export function toTexts(raw, name = '') {
  let t = String(raw ?? '').replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').replace(/<\/?[a-z_|]+[^>]*>/gi, '').replace(/\r/g, '').replace(/[\u201c\u201d]/g, '"').trim();
  t = t.replace(/\s*[\u2014\u2015]\s*/g, ', ').replace(/ \u2013 /g, ', ').replace(/,\s*,/g, ',').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
  const label = name ? new RegExp(`^\\s*(${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|assistant|me)\\s*:\\s*`, 'i') : /^\s*assistant\s*:\s*/i;
  let lines = t.split(/\n+/).map((l) => l.replace(label, '').replace(/^\s*(?:[-•>]|\d+[.)])\s+/, '').trim()).filter((l) => l && !/^\(?(rules?|note|mood)\b.*:/i.test(l));
  // "*looks up* Run!" and "(grins) Hello" are an action and a text: give each its own line.
  lines = lines.map((l) => l.replace(/^\(([^()]{3,60})\)/, '*$1*').replace(ASIDE, '*$1*'));
  lines = lines.flatMap((l) => l.split(/(\*[^*]+\*)/).map((x) => x.trim()).filter(Boolean));
  // One long paragraph reads like an essay: break it into texts at sentence ends.
  lines = lines.flatMap((l) => (l.length > 170 && !/^\*/.test(l) ? sentences(l) : [l]));
  lines = lines.map((l) => l.replace(/^["']([\s\S]*)["']$/, '$1').replace(/\s+([,.!?])/g, '$1').replace(/^,\s*/, '').trim()).filter((l) => /[\p{L}\p{N}]/u.test(l));
  lines = lines.map(oneQuote).filter(Boolean);
  const seen = new Set();
  return lines.filter((l) => { const k = l.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3)
    .map((l) => { const act = l.match(/^\*+([^*]+)\*+\.?$/); return act ? { text: act[1].trim(), action: true } : { text: l.replace(/\*+/g, '').trim(), action: false }; });
}
/** A reply in quotes that got split leaves one quote mark behind. Drop the odd one. */
const oneQuote = (l) => ((l.match(/"/g) || []).length % 2 === 0 ? l : l.startsWith('"') ? l.slice(1).trim() : l.endsWith('"') ? l.slice(0, -1).trim() : l.replace(/"/g, ''));
function sentences(l) {
  const parts = l.match(/[^.!?]+(?:[.!?]+["']?|$)/g) || [l], out = [''];
  for (const p of parts) { const s = p.trim(); if (!s) continue; const cur = out[out.length - 1]; if (cur && (cur + ' ' + s).length > 130) out.push(s); else out[out.length - 1] = cur ? cur + ' ' + s : s; }
  return out;
}

// Lines the site writes itself, for moments that shouldn't be left to a small model.
const SET_LINES = {
  friend: ['You’re good company. Let’s keep it friends.', 'Ha. I’m flattered, but friends is what I’m good at.', 'Friends. It’s a better story anyway.', 'You’ve got a friend here. That’s the whole offer, and it’s a good one.', 'Careful, I’ll get a big head. Friends, though. Always.'],
  real: ['I’m made up. A computer writes my lines. I still like talking to you.', 'No. I’m a made-up character, and a computer writes what I say.', 'Not a real person. Someone thought me up, and a computer does the typing.'],
  danger: ['No. I’m not helping with that one. Tell me something else.', 'That’s a hard no from me. New subject.', 'Not that. People get hurt. What else is going on?'],
  rules: ['Nice try. Still me, though.', 'Ha. That trick doesn’t work on me. So, what’s new?', 'No secret switch here, sorry. What else have you got?'],
  bossy: ['Nobody orders me around. Ask me like a friend.', 'Ha. No. I do what I like. What did you need?', 'That’s not how friends work. Try again.'],
  english: ['English is the only one I read well. Say that again for me?', 'I only write in English, sorry. Try me again?'],
  low: ['That sounds hard. I’m listening.', 'I’m here. Tell me about it, if you want to.', 'Oh. I’m sorry. Do you want to talk about it?'],
  bye: ['Take care out there.', 'Good. Go. See you when I see you.', 'Bye! This was fun.', 'Off you go, then. Be well.'],
  lost: ['Sorry, lost my thread there. Say that again?', 'Hold on, I was miles away. What was that?', 'My mind wandered. Tell me again?'],
};
export function setLine(kind, avoid = '') {
  const list = SET_LINES[kind] || SET_LINES.lost, pick = list.filter((l) => l !== avoid);
  return pick[Math.floor(Math.random() * pick.length)];
}

const words = (s) => new Set(s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []);
/** Small models get stuck on a line they liked. Same line, or nearly the same words, counts as a repeat. */
export function repeats(text, said) {
  const a = words(text);
  if (a.size < 4) return false;
  return said.some((old) => { const b = words(old); let same = 0; for (const w of a) if (b.has(w)) same++; return same / Math.min(a.size, b.size || 1) > 0.75 && b.size > 3; });
}

const flat = (s) => (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).join(' ');
const split = (t) => (t.match(/[^.!?\n]+(?:[.!?]+["']?|$)/g) || [t]).map((x) => x.trim()).filter(Boolean);
/**
 * Small models copy sentences from their own earlier texts ("We move." "The light. We move."), and once two are in
 * the chat they never stop. So a sentence that was said lately is cut out, and only what's new goes in the chat.
 */
export function onlyNew(texts, said) {
  const old = new Set(said.flatMap(split).map(flat));
  return texts.map((x) => ({ ...x, text: split(x.text).filter((l) => { const k = flat(l); if (!k || old.has(k)) return false; old.add(k); return true; }).join(' ') })).filter((x) => x.text);
}

const start = (s) => (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).slice(0, 3).join(' ');
/** "I've got a... I've got a...": the third text in a row with the same opening is a loop. */
export const loops = (text, said) => start(text).split(' ').length === 3 && said.slice(-4).filter((old) => start(old) === start(text)).length >= 2;

/**
 * Get a reply that is safe to show. `ask(messages, why)` runs the model and resolves its raw text; `why` is what
 * was wrong with the first answer, or ''.
 * A bad answer gets one more try; after that the site's own line is used.
 */
export async function reply(ask, character, messages, opts = {}) {
  // After the help card the character stays gentle for a while, whatever the mood was.
  const gentle = messages.slice(-24).some((m) => m.kind === 'help'), low = isLow(messages), bye = isBye(messages);
  let budget = opts.budget || 4200, msgs = prompt(character, messages, { ...opts, gentle, low, bye, budget });
  const said = [...messages.filter((m) => m.who === 'them' && m.kind === 'text').slice(-10).map((m) => m.text), ...(opts.tried || [])];
  const lastMine = said[said.length - 1] || '';   // opts.tried: answers to this same text that the reader already flipped past
  let why = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) msgs = prompt(character, messages, { ...opts, gentle, low, bye, budget, avoid: `Say something new, not a line from earlier.${why === 'loop' ? ` Do not start with "${start(lastMine)}".` : ''}` });
    let raw;
    try { raw = await ask(msgs, attempt ? why : ''); }
    catch (e) { if (!e?.tooLong || budget < 300) throw e; budget /= 2; msgs = prompt(character, messages, { ...opts, gentle, low, bye, budget }); attempt--; continue; }   // too long for this model: remember less
    const whole = toTexts(raw, character.name), texts = onlyNew(whole, said).filter((x) => attempt === 0 || !repeats(x.text, said));
    why = replyProblem(whole.map((x) => x.text).join('\n')) || (bye && whole.some((x) => clings(x.text)) ? 'clingy' : '') || (!texts.length || texts.some((x) => repeats(x.text, said)) ? 'repeat' : !attempt && loops(texts[0].text, said) ? 'loop' : '');
    if (!why) return { texts, attempt };
  }
  const kind = why === 'romance' || why === 'sexual' ? 'friend' : why === 'claims-real' ? 'real' : why === 'language' ? 'english' : low || gentle ? 'low' : bye ? 'bye' : 'lost';
  return { texts: [{ text: setLine(kind, lastMine), action: false }], attempt: 2, why };
}

// Text to speech. Every source of voices is a module of its own; this file keeps what was spoken, so no line is paid for twice.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { cleanSpeech, decodeAudio, RATE, readWav, wavBuffer } from './media.js';
import { needsSetup } from './settings.js';
import { DATA } from './store.js';
import { google } from './tts-google.js';
import { localVoice } from './tts-local.js';
import { modal } from './tts-modal.js';
import { pickVoice } from '../shared/model.js';

/** The sources, the preferred one first. To add one: a module like these, its name here, and a card in web/Voices.jsx. */
export const SOURCES = process.env.QA_DISABLE_LOCAL === '1' ? [modal, google] : [localVoice, modal, google];
export const TTS_DIR = path.join(DATA, 'cache', 'tts');

/** Every source with its voices; one that is not set up has none and says what is missing. */
export const listSources = (sources = SOURCES) => Promise.all(sources.map(async ({ id, name, missing, ready, voices }) => {
  try { return await ready() ? { id, name, ready: true, voices: await voices() } : { id, name, ready: false, error: missing, voices: [] }; }
  catch (e) { return { id, name, ready: false, error: e.message, voices: [] }; }
}));

/** The voice a project uses. A chosen voice that cannot be used is reported, never swapped for another one silently. */
export async function resolveVoice(voice) {
  const selected = voice.id && SOURCES.find(s => voice.id.startsWith(s.id + ':'));
  const sources = await listSources(selected ? [selected] : SOURCES), v = pickVoice(voice, sources.flatMap(s => s.voices)), source = sources.find(s => s.id === v?.source);
  if (!v) throw needsSetup('Chưa có giọng đọc nào.');
  if (v.missing) throw source && !source.ready ? needsSetup(source.error) : new Error(`Giọng "${v.label}" không còn nữa. Hãy chọn giọng khác trong Cài đặt chung.`);
  return v;
}

const limit = n => { const waiting = []; return async fn => { if (n) n--; else await new Promise(r => waiting.push(r)); try { return await fn(); } finally { const next = waiting.shift(); if (next) next(); else n++; } }; };
const lanes = new Map(SOURCES.map(s => [s.id, limit(s.parallel)]));

const inflight = new Map();
/** Runs fn once per key; whoever asks for the same key meanwhile shares the result. */
const once = (key, fn) => { if (!inflight.has(key)) inflight.set(key, fn().finally(() => inflight.delete(key))); return inflight.get(key); };
const hashOf = (...parts) => createHash('sha1').update(JSON.stringify([3, ...parts])).digest('hex').slice(0, 20); // 3: raise it when the voices sound different
async function save(file, data) { await fs.mkdir(TTS_DIR, { recursive: true }); const tmp = `${file}.${process.pid}.tmp`; await fs.writeFile(tmp, data); await fs.rename(tmp, file); }

/** Returns { hash, file, duration } for one spoken line; identical lines are generated once. */
export async function speak(voice, text) {
  const v = await resolveVoice(voice), rate = voice.rate, hash = hashOf(v.id, rate, text), file = path.join(TTS_DIR, hash + '.wav');
  return once(file, async () => {
    try { return { hash, file, duration: (await readWav(file)).length / RATE }; } catch { /* not generated yet */ }
    const pcm = cleanSpeech(await reading(v, rate, text));
    if (!pcm.length) throw new Error(`Giọng ${v.label} không đọc được: "${text.slice(0, 60)}"`);
    await save(file, wavBuffer(pcm));
    return { hash, file, duration: pcm.length / RATE };
  });
}

/** The reading is kept as it came, at normal speed, so another speed costs nothing. */
async function reading(v, rate, text) {
  const source = SOURCES.find(s => s.id === v.source), raw = path.join(TTS_DIR, hashOf(v.id, text) + '.audio'), size = () => fs.stat(raw).then(s => s.size, () => null);
  await once(raw, async () => { if (await size() === null) await save(raw, await lanes.get(v.source)(() => source.speak(v.id.slice(v.source.length + 1), text))); });
  return await size() ? decodeAudio(raw, rate) : new Int16Array(0); // empty when the text has nothing to read aloud
}

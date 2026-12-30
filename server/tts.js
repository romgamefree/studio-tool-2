// Text to speech: the voices built into macOS, plus Google Cloud when GOOGLE_TTS_API_KEY is set.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { cleanSpeech, decodeAudio, RATE, readWav, run, wavBuffer } from './media.js';
import { DATA } from './store.js';
import { pickVoice } from '../shared/model.js';

export const TTS_DIR = path.join(DATA, 'cache', 'tts');
const GOOGLE = () => process.env.GOOGLE_TTS_BASE || 'https://texttospeech.googleapis.com';
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy)$/;

const REASONS = {
  API_KEY_INVALID: 'Khóa không đúng. Kiểm tra GOOGLE_TTS_API_KEY trong file .env rồi chạy lại.',
  API_KEY_SERVICE_BLOCKED: 'Khóa này chưa được phép dùng Cloud Text-to-Speech API (phần API restrictions của khóa).',
  SERVICE_DISABLED: 'Dự án Google Cloud của khóa này chưa bật Cloud Text-to-Speech API.',
  BILLING_DISABLED: 'Dự án Google Cloud của khóa này chưa bật thanh toán (billing).',
};
const SECOND = process.env.GOOGLE_TTS_BASE ? 10 : 1000; // no need to be patient with a stand-in server
/** Chirp 3 HD allows 200 requests a minute and a long quiz needs more, so "busy" answers are retried for about a minute. */
async function google(url, body, waits = [2, 5, 10, 20, 30]) {
  const again = () => new Promise(r => setTimeout(r, waits[0] * SECOND)).then(() => google(url, body, waits.slice(1)));
  const r = await fetch(GOOGLE() + url, { method: body ? 'POST' : 'GET', headers: { 'X-Goog-Api-Key': process.env.GOOGLE_TTS_API_KEY, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(body ? 30000 : 8000) })
    .catch(() => null);
  if (!r) { if (waits.length > 3) return again(); throw new Error('Không kết nối được Google TTS. Kiểm tra mạng rồi thử lại.'); }
  const j = await r.json().catch(() => ({}));
  if ((r.status === 429 || r.status >= 500) && waits.length) return again();
  if (!r.ok) throw new Error('Google TTS: ' + (REASONS[j.error?.details?.find(d => d.reason)?.reason] || j.error?.message || `lỗi ${r.status}`));
  return j;
}

let cached;
export function listVoices() {
  cached ??= (async () => {
    const voices = [], notes = [];
    if (process.platform === 'darwin') for (const line of String(await run('say', ['-v', '?'])).split('\n')) {
      const m = /^(.+?)\s+([a-z]{2,3})[_-]([A-Z0-9]{2,3})\s+#/.exec(line);
      if (m && !NOVELTY.test(m[1])) voices.push({ id: 'say:' + m[1], lang: `${m[2]}-${m[3]}`, label: m[1], source: 'macOS' });
    }
    if (process.env.GOOGLE_TTS_API_KEY) try {
      for (const v of (await google('/v1/voices', null, [])).voices ?? []) for (const lang of v.languageCodes) if (/^(vi|en)-/.test(lang)) voices.push({ id: 'google:' + v.name, lang, label: v.name.replace(lang + '-', '') + (v.ssmlGender === 'FEMALE' ? ' (nữ)' : v.ssmlGender === 'MALE' ? ' (nam)' : ''), source: 'Google' });
    } catch (e) { notes.push(e.message); }
    const order = l => (l.startsWith('vi') ? 0 : l.startsWith('en') ? 1 : 2);
    voices.sort((a, b) => order(a.lang) - order(b.lang) || a.lang.localeCompare(b.lang) || a.source.localeCompare(b.source) || a.label.localeCompare(b.label));
    if (notes.length) cached = undefined; // retry Google next time
    return { voices, notes };
  })();
  return cached;
}

/** The chosen voice, or the first of the project's language. Google voices are never swapped for another one silently. */
export async function resolveVoice(voice) {
  if (voice.id.startsWith('google:')) {
    if (!process.env.GOOGLE_TTS_API_KEY) throw new Error('Video này dùng giọng Google nhưng file .env chưa có GOOGLE_TTS_API_KEY.');
    return { id: voice.id, lang: voice.lang, label: voice.id.slice(7), source: 'Google' };
  }
  const { voices, notes } = await listVoices(); if (!voice.id && notes.length) throw new Error(notes[0]);
  const found = pickVoice(voice, voices); if (!found) throw new Error('Máy này chưa có giọng đọc nào. Hãy thêm GOOGLE_TTS_API_KEY vào file .env.');
  return found;
}

let slots = 4; const waiting = [];
async function limited(fn) { if (slots) slots--; else await new Promise(r => waiting.push(r)); try { return await fn(); } finally { const next = waiting.shift(); if (next) next(); else slots++; } }

const inflight = new Map();
/** Returns { hash, file, duration } for one spoken line; identical lines are generated once. */
export async function speak(voice, text) {
  const v = await resolveVoice(voice), rate = voice.rate, hash = createHash('sha1').update(JSON.stringify([2, v.id, v.lang, rate, text])).digest('hex').slice(0, 20), file = path.join(TTS_DIR, hash + '.wav');
  if (!inflight.has(hash)) inflight.set(hash, (async () => {
    try { return { hash, file, duration: (await readWav(file)).length / RATE }; } catch { /* not generated yet */ }
    const pcm = cleanSpeech(await limited(() => synth(v, rate, text)));
    if (!pcm.length) throw new Error(`Giọng ${v.label} không đọc được: "${text.slice(0, 60)}"`);
    await fs.mkdir(TTS_DIR, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`; await fs.writeFile(tmp, wavBuffer(pcm)); await fs.rename(tmp, file);
    return { hash, file, duration: pcm.length / RATE };
  })().finally(() => inflight.delete(hash)));
  return inflight.get(hash);
}

async function synth(v, rate, text) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-tts-'));
  try {
    const raw = path.join(dir, 'raw');
    if (v.id.startsWith('google:')) {
      const j = await google('/v1/text:synthesize', { input: { text }, voice: { languageCode: v.lang, name: v.id.slice(7) }, audioConfig: { audioEncoding: 'LINEAR16', speakingRate: rate } });
      await fs.writeFile(raw, Buffer.from(j.audioContent ?? '', 'base64'));
      return await decodeAudio(raw);
    }
    await run('say', ['-v', v.id.slice(4), '-r', Math.round(178 * rate), '-o', raw + '.aiff', '-f', '-'], { input: text });
    return await decodeAudio(raw + '.aiff');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

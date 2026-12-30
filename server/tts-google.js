// Voices of Google Cloud Text-to-Speech, used with the user's own API key.
import fs from 'node:fs/promises';
import path from 'node:path';
import { changeSettings, needsSetup, readSettings } from './settings.js';
import { DATA, httpError } from './store.js';

const BASE = process.env.GOOGLE_TTS_BASE || 'https://texttospeech.googleapis.com', SECOND = process.env.GOOGLE_TTS_BASE ? 10 : 1000; // no need to be patient with a stand-in server
const LIST = path.join(DATA, 'cache', 'google-voices.json');

const REASONS = {
  API_KEY_INVALID: 'Google không nhận khóa này. Hãy chép lại cả khóa.',
  CREDENTIALS_MISSING: 'Loại khóa này không dùng được để đọc. Khóa lấy ở Google AI Studio (bắt đầu bằng "AQ.") chỉ dành cho Gemini, hãy tạo khóa trong Google Cloud Console.',
  API_KEY_SERVICE_BLOCKED: 'Khóa chưa được phép dùng Cloud Text-to-Speech API. Thêm API này ở phần API restrictions của khóa.',
  SERVICE_DISABLED: 'Dự án Google Cloud của khóa này chưa bật Cloud Text-to-Speech API. Bật xong hãy đợi vài phút rồi thử lại.',
  BILLING_DISABLED: 'Dự án Google Cloud của khóa này chưa bật thanh toán (billing).',
};
const LIMITED = /^API_KEY_(HTTP_REFERRER|IP_ADDRESS|ANDROID_APP|IOS_APP)_BLOCKED$/;

/** Chirp 3 HD allows 200 requests a minute and a long quiz needs more, so "busy" answers are retried for about a minute. */
async function call(key, url, body, waits = [2, 5, 10, 20, 30]) {
  const again = () => new Promise(r => setTimeout(r, waits[0] * SECOND)).then(() => call(key, url, body, waits.slice(1)));
  const r = await fetch(BASE + url, { method: body ? 'POST' : 'GET', headers: { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(body ? 30000 : 8000) }).catch(() => null);
  if (!r) { if (waits.length > 3) return again(); throw new Error('Không kết nối được Google. Kiểm tra mạng rồi thử lại.'); }
  const j = await r.json().catch(() => ({}));
  if ((r.status === 429 || r.status >= 500) && waits.length) return again();
  if (r.ok) return j;
  const reason = j.error?.details?.find(d => d.reason)?.reason ?? '';
  if (LIMITED.test(reason)) throw needsSetup('Khóa đang giới hạn theo trang web, ứng dụng hoặc địa chỉ IP. Chọn None ở phần Application restrictions của khóa.');
  throw REASONS[reason] ? needsSetup(REASONS[reason]) : new Error('Google báo lỗi: ' + (j.error?.message ?? r.status));
}

const say = async (key, name, text, waits) => Buffer.from((await call(key, '/v1/text:synthesize', { input: { text }, voice: { languageCode: name.split('-', 2).join('-'), name }, audioConfig: { audioEncoding: 'LINEAR16' } }, waits)).audioContent ?? '', 'base64');

/** Vietnamese and English voices, kept on disk so that the page also opens without a connection. */
async function download(key) {
  const { voices = [] } = await call(key, '/v1/voices', null, []);
  // a name without its language belongs to a Gemini voice, which API keys cannot use
  return voices.flatMap(v => v.languageCodes.filter(lang => /^(vi|en)-/.test(lang) && v.name.startsWith(lang + '-')).map(lang => ({ name: v.name, lang, sex: { FEMALE: 'nữ', MALE: 'nam' }[v.ssmlGender] })));
}
async function keep(list) { await fs.mkdir(path.dirname(LIST), { recursive: true }); await fs.writeFile(LIST + '.tmp', JSON.stringify(list)); await fs.rename(LIST + '.tmp', LIST); return list; }

const TYPES = ['Chirp3-HD', 'Chirp-HD', 'Studio', 'Neural2', 'Wavenet', 'Standard'], TITLES = { 'Chirp3-HD': 'Chirp 3 HD', 'Chirp-HD': 'Chirp HD', Wavenet: 'WaveNet' }, languages = new Intl.DisplayNames(['vi'], { type: 'language' });
const rank = (list, x) => (list.indexOf(x) + 1 || 99);

export const google = {
  id: 'google', name: 'Google Cloud', missing: 'Chưa có khóa Google.', parallel: 4,
  ready: async () => !!(await readSettings()).google?.key,

  async voices() {
    const list = await fs.readFile(LIST, 'utf8').then(JSON.parse).catch(async () => keep(await download((await readSettings()).google.key)));
    return list.map(({ name, lang, sex }) => {
      const [, type, own] = /^(.+)-([^-]+)$/.exec(name.slice(lang.length + 1)) ?? [null, '', name.slice(lang.length + 1)], title = TITLES[type] ?? type;
      return { id: 'google:' + name, lang, source: 'google', type, group: `${languages.of(lang)} · ${title}`, label: (type === 'Chirp3-HD' ? own : `${title} ${own}`) + (sex ? ` (${sex})` : '') };
    }).sort((a, b) => rank(['vi-VN', 'en-US', 'en-GB'], a.lang) - rank(['vi-VN', 'en-US', 'en-GB'], b.lang) || a.lang.localeCompare(b.lang) || rank(TYPES, a.type) - rank(TYPES, b.type) || a.type.localeCompare(b.type) || a.label.localeCompare(b.label));
  },

  speak: async (name, text) => say((await readSettings()).google.key, name, text),

  async status() {
    const key = (await readSettings()).google?.key; if (!key) return { state: 'setup' };
    const info = { key: key.slice(-4) };
    try { const list = await keep(await download(key)); return { ...info, state: 'ready', count: list.filter(v => v.lang === 'vi-VN').length }; }
    catch (e) { return { ...info, state: 'error', message: e.message }; }
  },

  /** Only a key that can really speak is kept: some problems, such as missing billing, do not show before that. */
  async connect({ key }) {
    key = String(key ?? '').trim(); if (!/^[\w.-]{20,200}$/.test(key)) throw httpError(400, 'Đây không phải khóa API. Khóa là một chuỗi liền, thường bắt đầu bằng "AIza".');
    const list = await download(key), first = list.find(v => v.lang === 'vi-VN') ?? list[0]; if (!first) throw new Error('Google không trả về giọng nào cho khóa này.');
    await say(key, first.name, 'Xin chào.', []); await keep(list); await changeSettings(s => { s.google = { key }; });
  },
  async disconnect() { await changeSettings(s => { delete s.google; }); await fs.rm(LIST, { force: true }); },
};

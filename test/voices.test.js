// The sources of voices and their set-up on the page.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { G, KEY, startServer, V } from './stand-ins.js';

let app, dir, call, say, calls, google;
before(async () => { app = await startServer(5392); ({ dir, call, say, calls, google } = app); });
after(() => app?.stop());

test('voices: the login of this computer is used, and another speed needs no other call', async () => {
  const { sources, voices } = (await call('GET', '/api/meta')).body; assert.deepEqual(sources.map(s => [s.id, s.ready]), [['modal', true], ['google', false]]); assert.equal(voices[0].id, V); assert.equal(voices.length, 25);
  const [normal, same] = await Promise.all([say('Xin chào.'), say('Xin chào.')]), fast = await say('Xin chào.', V, 1.25); assert.equal(normal.status, 200, normal.body.error); assert.equal(same.body.lines.a.url, normal.body.lines.a.url);
  assert.ok(Math.abs(fast.body.lines.a.duration / normal.body.lines.a.duration - .8) < .08, `${normal.body.lines.a.duration} -> ${fast.body.lines.a.duration}`);
  const made = await calls(); assert.equal(made.length, 1); assert.equal(made[0].account, 'Nha'); assert.equal(made[0].path, 'qa-video-tts/Voice/speak'); assert.deepEqual(made[0].args, ['Xin chào.', 'Quỳnh Anh', 904883019]);
  assert.match((await say('🙂')).body.error, /không đọc được/); assert.match((await say('Xin chào.', 'modal:Tên Cũ')).body.error, /Tên Cũ.*không còn/);
});

test('Modal on the page: accounts are added, switched and removed, and the voice is installed with one click', async () => {
  const at = '/api/sources/modal', put = body => call('PUT', at, body), settled = async () => { for (;;) { const s = (await call('GET', at)).body; if (s.state !== 'busy') return s; await new Promise(r => setTimeout(r, 60)); } };
  assert.deepEqual((await call('GET', at)).body, { account: 'Nha', accounts: [{ name: 'Khac', added: false }, { name: 'Nha', added: false }], state: 'ready', credit: { left: 30, of: 30, least: 3 } });
  for (const [token, message] of [['ak-Moi', /as-/], ['hello', /ak-/], ['ak-Sai as-Sai', /không nhận token này/]]) { const r = await put({ token }); assert.equal(r.status, 400); assert.match(r.body.error, message); }
  assert.equal((await put({ account: 'Ai đó' })).status, 400);

  const added = await put({ token: ' modal token set --token-id ak-Moi --token-secret as-Moi --profile=x ' }); assert.deepEqual([added.body.state, added.body.account], ['deploy', 'Moi']); assert.deepEqual(added.body.accounts[0], { name: 'Moi', added: true });
  const early = await say('Chưa cài.'); assert.deepEqual([early.status, early.body.setup], [400, true]); assert.match(early.body.error, /chưa cài giọng đọc/);
  await fs.writeFile(path.join(dir, 'no-credit'), ''); assert.equal((await call('POST', at + '/deploy')).body.state, 'busy'); assert.equal((await call('POST', at + '/deploy')).status, 409);
  const failed = await settled(); assert.equal(failed.state, 'deploy'); assert.match(failed.message, /no credit left/); await fs.rm(path.join(dir, 'no-credit'));
  await call('POST', at + '/deploy'); const done = await settled(); assert.deepEqual([done.state, done.message], ['ready', undefined]); assert.equal((await say('Đã cài.')).status, 200); assert.equal((await calls()).at(-1).account, 'Moi');
  const line = (await fs.readFile(path.join(dir, 'deploys'), 'utf8')).trim().split('\n').at(-1); assert.match(line, /^ak-Moi as-Moi \/dev\/null --python 3\.12 --from modal>=1\.7,<2 modal deploy modal\/tts\.py$/);

  assert.deepEqual([(await put({ account: 'Khac' })).body.state, (await put({ account: 'Nha' })).body.state], ['deploy', 'ready']); await put({ account: 'Moi' });
  const left = (await call('DELETE', at + '?account=Moi')).body; assert.deepEqual([left.account, left.accounts.length], ['Nha', 2]); assert.equal((await call('POST', '/api/sources/google/deploy')).status, 404); assert.equal((await call('GET', '/api/sources/constructor')).status, 404);
});

test('Modal credit: below 3 USD nothing new is spoken, and an account that has enough goes on', async () => {
  const at = '/api/sources/modal', look = async () => (await call('GET', at)).body, use = async account => (await call('PUT', at, { account })).body, spent = (account, what) => fs.writeFile(path.join(dir, 'used-' + account), what), asked = async () => (await fs.readFile(path.join(dir, 'asked'), 'utf8')).trim().split('\n');
  await spent('Nha', '27.00000000'); let s = await look(); assert.deepEqual([s.state, s.credit.left], ['ready', 3]); const times = (await asked()).length; for (const r of await Promise.all(['Còn đúng ba đô.', 'Câu hai.', 'Câu ba.'].map(t => say(t)))) assert.equal(r.status, 200, r.body.error);
  assert.equal((await asked()).length, times, 'not asked again for every line'); assert.equal((await asked()).at(-1), new Date().toISOString().slice(0, 7) + '-01T00:00:00.000Z');

  await spent('Nha', '26.51000000 0.50000000'); s = await look(); assert.deepEqual([s.state, s.credit.left], ['low', 2.99], 'what was charged to the card counts too'); assert.match(s.message, /Nha còn 2,99 USD tín dụng, dưới mức 3 USD .*chọn tài khoản khác/);
  const made = (await calls()).length, refused = await say('Câu mới.'); assert.deepEqual([refused.status, refused.body.setup, refused.body.error], [400, true, s.message]);
  assert.equal((await say('Còn đúng ba đô.', V, 1.2)).status, 200, 'a line spoken earlier still plays');
  const id = (await call('POST', '/api/projects', { name: 'Hết tín dụng' })).body.id, job = (await call('POST', `/api/projects/${id}/render`, { height: 720 })).body.job; let j; do { await new Promise(r => setTimeout(r, 60)); j = (await call('GET', `/api/jobs/${job}`)).body; } while (j.state === 'running');
  assert.deepEqual([j.state, j.setup, j.error], ['error', true, s.message]); assert.equal((await calls()).length, made, 'Modal was not asked to speak');

  await fs.writeFile(path.join(dir, 'on-Khac'), ''); s = await use('Khac'); assert.deepEqual([s.state, s.credit.left], ['ready', 30]); assert.equal((await say('Câu mới.')).status, 200); assert.equal((await calls()).at(-1).account, 'Khac');
  assert.equal((await use('Nha')).state, 'low'); assert.equal((await say('Câu khác.')).status, 400);
  for (const [what, message] of [['secret', /quyền xem thanh toán/], ['nothing', /Không đọc được số tín dụng/]]) { await spent('Khac', what); s = await use('Khac'); assert.equal(s.state, 'error'); assert.match(s.message, message); const r = await say('Câu khác.'); assert.deepEqual([r.status, r.body.setup], [400, true]); }
  await spent('Nha', '0.00000000'); await use('Nha'); const limit = (await say('HẠN MỨC')).body; assert.equal(limit.setup, true); assert.match(limit.error, /giới hạn chi tiêu/);
});

test('Google on the page: only a key that can speak is kept, and it never leaves this computer', async () => {
  const at = '/api/sources/google', put = key => call('PUT', at, { key }), file = path.join(dir, 'settings.json'); assert.deepEqual((await call('GET', at)).body, { state: 'setup' });
  for (const [key, message] of [['', /không phải khóa/], ['AIza good\nkey-0000000000000', /không phải khóa/], ['AIzaSy-wrong-key-0000000', /không nhận khóa/], ['AQ.Ab8RN6-from-ai-studio-000', /Google AI Studio/], ['AIzaSy-website-key-00000', /Application restrictions/], ['AIzaSy-no-billing-00000', /thanh toán/]]) { const r = await put(key); assert.equal(r.status, 400, key); assert.match(r.body.error, message); }
  assert.equal((await call('GET', '/api/meta')).body.sources[1].ready, false); const early = await say('Xin chào.', G); assert.deepEqual([early.status, early.body.setup, early.body.error], [400, true, 'Chưa có khóa Google.']);

  const saved = await put(` ${KEY}\n`); assert.deepEqual(saved.body, { key: '9xYz', state: 'ready', count: 2 }, saved.body.error); const meta = (await call('GET', '/api/meta')).body, own = meta.voices.filter(v => v.source === 'google');
  assert.equal(meta.voices[0].id, V); assert.deepEqual(own.map(v => [v.id, v.group, v.label]), [[G, 'Tiếng Việt (Việt Nam) · Chirp 3 HD', 'Achernar (nữ)'], ['google:vi-VN-Standard-B', 'Tiếng Việt (Việt Nam) · Standard', 'Standard B (nam)'], ['google:en-US-Neural2-C', 'Tiếng Anh (Mỹ) · Neural2', 'Neural2 C (nữ)']]);
  assert.ok(!JSON.stringify([saved, meta, await call('GET', at)]).includes(KEY)); assert.ok((await fs.readFile(file, 'utf8')).includes(KEY)); assert.equal((await fs.stat(file)).mode & 0o777, 0o600);

  google.asked.length = 0; google.slow = 2; const [normal, fast] = [await say('Thủ đô của Nhật Bản?', G), await say('Thủ đô của Nhật Bản?', G, .8)]; assert.equal(normal.status, 200, normal.body.error); assert.ok(fast.body.lines.a.duration > 1.15 * normal.body.lines.a.duration);
  assert.deepEqual(google.asked, [{ input: { text: 'Thủ đô của Nhật Bản?' }, voice: { languageCode: 'vi-VN', name: G.slice(7) }, audioConfig: { audioEncoding: 'LINEAR16' } }], 'busy answers are retried, another speed is free');

  await fs.rm(path.join(dir, 'cache', 'google-voices.json')); assert.equal((await call('GET', '/api/meta')).body.voices.length, 28, 'the list is fetched again when the cache was deleted');
  assert.deepEqual((await call('DELETE', at)).body, { state: 'setup' }); assert.ok(!(await fs.readFile(file, 'utf8')).includes(KEY)); assert.equal((await say('Thủ đô của Nhật Bản?', G)).body.error, 'Chưa có khóa Google.');
});


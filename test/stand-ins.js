// A real server with stand-ins for Modal, Google and the installer, so that tests need no account and cost nothing.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { RATE, wavBuffer } from '../server/media.js';

export const V = 'modal:Quỳnh Anh', G = 'google:vi-VN-Chirp3-HD-Achernar', KEY = 'AIzaSy-good-key-for-the-tests-9xYz';

// `import 'modal'` gives the server this module. The token ak-Nha belongs to the account "Nha", and ak-Sai is refused.
// An account speaks once it is deployed (a file on-<account>): every line is the prepared recording, and calls are written down.
// A file used-<account> holds the credit used this month and, after a space, what was charged to the card.
const MODAL = `import fs from 'node:fs'; import { registerHooks } from 'node:module'; import { setTimeout as wait } from 'node:timers/promises';
  registerHooks({ resolve: (name, context, next) => (name === 'modal' ? { url: import.meta.url, shortCircuit: true } : next(name, context)) });
  const dir = process.env.QA_DATA_DIR; let busy = 0;
  export class ModalClient {
    constructor({ tokenId, tokenSecret }) { this.account = tokenId.slice(3); this.ok = tokenId !== 'ak-Sai' && tokenSecret === 'as-' + this.account; }
    login() { if (!this.ok) throw new Error('/modal.client.ModalClient/AuthTokenGet UNAUTHENTICATED: Token not found'); return this.account; }
    cpClient = {
      workspaceNameLookup: async () => ({ username: this.login() }),
      workspaceBillingSummary: async ({ startTimestamp: s }) => {
        const file = dir + '/used-' + this.login(), [used, card = '0.00000000'] = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(' ') : ['0.00000000']; fs.appendFileSync(dir + '/asked', s.toISOString() + '\\n');
        if (used === 'secret') throw new Error('/modal.client.ModalClient/WorkspaceBillingSummary PERMISSION_DENIED: no access');
        return { endTimestamp: new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 1)), billedCost: card, adjustments: used === 'nothing' ? {} : { Credits: '-' + used } };
      },
    };
    cls = { fromName: async (app, cls) => { if (!fs.existsSync(dir + '/on-' + this.login())) throw Object.assign(new Error('not found'), { name: 'NotFoundError' }); return { instance: async () => ({ method: m => ({ remote: this.remote([app, cls, m].join('/')) }) }) }; } };
    remote = path => async args => { busy++; fs.appendFileSync(dir + '/calls.jsonl', JSON.stringify({ account: this.account, path, args, busy }) + '\\n'); await wait(20); busy--; if (args[0].includes('LỖI')) throw new Error('Remote error: bad text'); if (args[0].includes('HẠN MỨC')) throw new Error('Container terminated due to reaching billing cycle spend limit'); return args[0] === '🙂' ? Buffer.alloc(0) : fs.readFileSync(dir + '/voice.wav'); };
  }`;
// "modal deploy" as the server starts it
const UVX = `#!/bin/sh
echo "$MODAL_TOKEN_ID $MODAL_TOKEN_SECRET $MODAL_CONFIG_PATH $*" >> "$QA_DATA_DIR/deploys"; sleep 0.4
if [ -f "$QA_DATA_DIR/no-credit" ]; then echo "Building image"; echo "Error: no credit left" >&2; exit 1; fi
touch "$QA_DATA_DIR/on-\${MODAL_TOKEN_ID#ak-}"`;

// the recording: 0.2 s of silence, then a tone of 0.8 s
const voice = wavBuffer(Int16Array.from({ length: RATE }, (_, i) => (i < .2 * RATE ? 0 : 9000 * Math.sin(i * 2 * Math.PI * 300 / RATE))));

const refuse = (code, reason) => [code, { error: { code, message: reason, details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason }] } }];
function googleAnswer(state, url, key, body) {
  if (key.startsWith('AQ.')) return refuse(401, 'CREDENTIALS_MISSING'); if (key.includes('website')) return refuse(403, 'API_KEY_HTTP_REFERRER_BLOCKED'); if (!key.includes('good') && !key.includes('no-billing')) return refuse(400, 'API_KEY_INVALID');
  if (url === '/v1/voices') return [200, { voices: [['Achernar', ['en-US', 'vi-VN'], 'FEMALE'], ['en-US-Neural2-C', ['en-US'], 'FEMALE'], ['vi-VN-Standard-B', ['vi-VN'], 'MALE'], ['fr-FR-Standard-A', ['fr-FR'], 'FEMALE'], [G.slice(7), ['vi-VN'], 'FEMALE']].map(([name, languageCodes, ssmlGender]) => ({ name, languageCodes, ssmlGender })) }];
  if (key.includes('no-billing')) return refuse(403, 'BILLING_DISABLED'); if (state.slow > 0) { state.slow--; return [429, { error: { message: 'quota' } }]; }
  state.asked.push(body); return [200, { audioContent: voice.toString('base64') }];
}

/** `google.asked` lists what Google was asked to speak; `google.slow` is how many requests are told to come back later. */
export async function startServer(port) {
  const base = `http://127.0.0.1:${port}`, google = { asked: [], slow: 0 }, dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-e2e-'));
  await fs.mkdir(path.join(dir, 'bin')); await fs.writeFile(path.join(dir, 'bin', 'uvx'), UVX, { mode: 0o755 }); await fs.writeFile(path.join(dir, 'voice.wav'), voice); await fs.writeFile(path.join(dir, 'on-Nha'), '');
  await fs.writeFile(path.join(dir, 'modal.toml'), '[Khac]\ntoken_id = "ak-Khac"\ntoken_secret = "as-Khac"\n\n[Nha]\ntoken_id = "ak-Nha"\ntoken_secret = "as-Nha"\nactive = true\n');
  const online = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const [status, answer] = googleAnswer(google, q.url, q.headers['x-goog-api-key'] ?? '', b && JSON.parse(b)); r.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer)); });
  await new Promise(r => online.listen(0, '127.0.0.1', r));
  const env = { ...process.env, QA_DISABLE_LOCAL: '1', PORT: port, QA_DATA_DIR: dir, PATH: path.join(dir, 'bin') + path.delimiter + process.env.PATH, MODAL_CONFIG_PATH: path.join(dir, 'modal.toml'), GOOGLE_TTS_BASE: `http://127.0.0.1:${online.address().port}` };
  const server = spawn(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(MODAL), 'server/index.js'], { cwd: path.resolve(import.meta.dirname, '..'), env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { server.stdout.once('data', r); server.once('exit', () => j(new Error('server did not start'))); });

  const call = async (method, url, body, headers = {}) => { const raw = body instanceof Uint8Array, r = await fetch(base + url, { method, body: raw ? body : body && JSON.stringify(body), headers: { ...(body && !raw && { 'Content-Type': 'application/json' }), ...headers } }), t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j }; };
  return {
    dir, google, call,
    say: (text, voice = V, rate = 1) => call('POST', '/api/tts', { voice: { id: voice, lang: 'vi-VN', rate }, lines: { a: text } }),
    calls: async () => (await fs.readFile(path.join(dir, 'calls.jsonl'), 'utf8').catch(() => '')).split('\n').filter(Boolean).map(l => JSON.parse(l)), // what Modal was asked to speak
    stop: async () => { server.kill(); online.close(); await fs.rm(dir, { recursive: true, force: true }); },
  };
}

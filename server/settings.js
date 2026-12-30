// Keys and accounts of the voice sources, entered on the web page. They stay in data/settings.json, which only this
// user of the computer can read, and are never sent back to the browser.
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA, httpError } from './store.js';

const FILE = path.join(DATA, 'settings.json');
let settings, last = Promise.resolve();

export const readSettings = async () => (settings ??= await fs.readFile(FILE, 'utf8').then(JSON.parse).catch(e => {
  if (e.code === 'ENOENT') return {};
  throw new Error('Không đọc được file data/settings.json. Hãy xóa file này rồi nhập lại khóa trên web.');
}));

/** `change` edits a copy, which then replaces the file in one step. */
export const changeSettings = change => (last = last.catch(() => {}).then(async () => {
  const next = structuredClone(await readSettings()), tmp = FILE + '.tmp'; change(next);
  await fs.mkdir(DATA, { recursive: true }); await fs.writeFile(tmp, JSON.stringify(next, null, 1), { mode: 0o600 }); await fs.rename(tmp, FILE);
  settings = next;
}));

/** An error the user can fix under "Cấu hình giọng đọc"; the page shows a button to it. */
export const needsSetup = message => Object.assign(httpError(400, message), { setup: true });

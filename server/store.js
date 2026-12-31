// Projects live in data/projects/<id>/: project.json, assets/, cache/, output/. A project is a quiz video, or a wall video when its type is "wall".
import { seedPictures, seedPizza } from './guess-samples.js';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultProject, normalizeProject, uid } from '../shared/model.js';
import { defaultWall, normalizeWall } from '../shared/wall/model.js';
import { ffmpeg, PREP_VERSION, prepareBackground, prepareTransition, probe } from './media.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.resolve(process.env.QA_DATA_DIR || path.join(ROOT, 'data'));
const PROJECTS = path.join(DATA, 'projects');

const normalize = raw => (raw?.type === 'wall' ? normalizeWall(raw) : normalizeProject(raw));
export const httpError = (status, message) => Object.assign(new Error(message), { status });
export function projectDir(id) { if (!/^[a-z0-9]{4,40}$/.test(id)) throw httpError(404, 'Không tìm thấy dự án.'); return path.join(PROJECTS, id); }
export const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'video';

async function write(id, p) {
  const file = path.join(projectDir(id), 'project.json'), tmp = `${file}.${uid()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ ...p, updatedAt: new Date().toISOString() }, null, 1)); await fs.rename(tmp, file);
}

export async function readProject(id) {
  const raw = await fs.readFile(path.join(projectDir(id), 'project.json'), 'utf8').catch(() => { throw httpError(404, 'Không tìm thấy dự án.'); }), j = JSON.parse(raw);
  return { ...normalize(j), id, updatedAt: j.updatedAt };
}

export async function listProjects() {
  const ids = await fs.readdir(PROJECTS).catch(() => []);
  const all = await Promise.all(ids.map(id => readProject(id).catch(() => null)));
  return all.filter(Boolean).map(p => ({ id: p.id, template: p.template, name: p.name, updatedAt: p.updatedAt, type: p.type ?? 'quiz', questions: p.questions?.length ?? 0, walls: p.rounds?.length ?? 0 })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createProject(name, template, type) {
  const id = uid(); await fs.mkdir(path.join(projectDir(id), 'assets'), { recursive: true });
  if (type === 'wall') { await write(id, normalizeWall(defaultWall(name || undefined))); return readProject(id); }
  const project = defaultProject(name || undefined, template);
  if (project.avoid) await seedPizza(project,projectDir(id));
  if (project.guess && project.template!=='emoji') await seedPictures(project,projectDir(id));
  await write(id,normalizeProject(project));
  return readProject(id);
}

export async function duplicateProject(id) {
  const p = await readProject(id), copy = uid();
  await fs.cp(path.join(projectDir(id), 'assets'), path.join(projectDir(copy), 'assets'), { recursive: true });
  await write(copy, normalize({ ...p, rev: 0, name: `${p.name} (bản sao)` })); return readProject(copy);
}

/** Deleted projects are moved to data/trash so they can be recovered by hand. */
export async function trashProject(id) {
  await readProject(id); await fs.mkdir(path.join(DATA, 'trash'), { recursive: true }); await fs.rm(path.join(projectDir(id), 'cache'), { recursive: true, force: true });
  await fs.rename(projectDir(id), path.join(DATA, 'trash', `${id}-${Date.now()}`));
}

const saving = new Map();
/** Rejects a save based on an outdated revision, so two open tabs cannot overwrite each other. */
export function saveProject(id, raw) {
  const next = (saving.get(id) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const old = await readProject(id), p = normalize({ ...raw, type: old.type }); // a save never turns one kind of video into the other
    if (p.rev !== old.rev) throw httpError(409, 'Dự án vừa được sửa ở một cửa sổ khác. Hãy tải lại trang.');
    p.rev++; await write(id, p); return p.rev;
  });
  saving.set(id, next); return next;
}

// ---------- uploads ----------
const hashFile = async file => { const h = createHash('sha1'); for await (const c of createReadStream(file)) h.update(c); return h.digest('hex').slice(0, 12); };
const imageType = b => (b.readUInt32BE(0) === 0x89504e47 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null);

/** Files a finished upload under a content hash and returns the reference stored in the project. */
export async function addAsset(id, kind, tmp, { name = '', cutout = false }) {
  const assets = path.join(projectDir(id), 'assets'), hash = await hashFile(tmp);
  await fs.mkdir(assets, { recursive: true });
  if (kind === 'image' || kind === 'logo') {
    const fh = await fs.open(tmp), head = Buffer.alloc(16); await fh.read(head, 0, 16, 0); await fh.close();
    const ext = imageType(head); if (!ext) throw httpError(400, 'Ảnh phải là PNG, JPG hoặc WebP.');
    if (!(await probe(tmp).catch(() => ({}))).video) throw httpError(400, 'File ảnh bị hỏng.');
    const file = `${kind === 'logo' ? 'logo' : 'img'}-${hash}.${ext}`; await fs.copyFile(tmp, path.join(assets, file)); return { file, cutout };
  }
  if(kind==='fact'||kind==='clue'){
    const clue=kind==='clue', size=clue?'1152:648':'1920:780';
    const info=await probe(tmp).catch(()=>null);
    if(!info?.video || info.still || !info.duration) throw httpError(400,'Hãy chọn một video có thời lượng hợp lệ.');
    const file=kind+'-'+hash+'.mp4', work=path.join(assets,uid()+'.mp4');
    try{
      await ffmpeg(['-i',tmp,'-map','0:v:0','-t',clue?30:7,'-an','-vf',
        `fps=30,scale=${size}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${size}:(ow-iw)/2:(oh-ih)/2:color=0x091332,setsar=1`,
        '-c:v','libx264','-preset','veryfast','-crf',18,'-pix_fmt','yuv420p','-movflags','+faststart',work]);
      if(!(await probe(work)).duration) throw Error('Video trống');
      await fs.rename(work,path.join(assets,file));
      if(clue){
        const poster='img-'+hash+'.jpg';
        await ffmpeg(['-i',path.join(assets,file),'-frames:v',1,'-q:v',2,path.join(assets,poster)]);
        return {file,name,poster:{file:poster,cutout:false}};
      }
      return {file,name};
    }catch{
      await fs.rm(work,{force:true});
      throw httpError(400,'Không xử lý được video. Hãy thử MP4 hoặc MOV khác.');
    }
  }
  if (kind === 'music') {
    const ext = (/\.(mp3|wav|m4a|aac|ogg|flac)$/i.exec(name)?.[1] ?? '').toLowerCase(); if (!ext) throw httpError(400, 'Nhạc phải là MP3, WAV, M4A, AAC, OGG hoặc FLAC.');
    if (!(await probe(tmp).catch(() => ({}))).audio) throw httpError(400, 'File nhạc bị hỏng hoặc không có tiếng.');
    const file = `music-${hash}.${ext}`; await fs.copyFile(tmp, path.join(assets, file)); return { file, name };
  }
  const [prefix, prepare] = { background: ['bg', prepareBackground], transition: ['tr', prepareTransition] }[kind] ?? []; if (!prefix) throw httpError(400, 'Loại file không hỗ trợ.');
  if (!(await probe(tmp).catch(() => ({}))).video) throw httpError(400, 'Không đọc được file này. Hãy dùng video MP4 hoặc MOV.');
  const dir = `${prefix}-${hash}`; return { dir, name, ...(await prepared(path.join(assets, dir), tmp, prepare)) };
}

async function prepared(dir, src, prepare) {
  const done = await fs.readFile(path.join(dir, 'info.json'), 'utf8').then(JSON.parse, () => null); if (done?.v === PREP_VERSION) return done;
  const work = `${dir}.${uid()}`; await fs.mkdir(work, { recursive: true });
  try { const info = await prepare(src, work); await fs.rm(dir, { recursive: true, force: true }); await fs.rename(work, dir); return info; }
  catch (e) { await fs.rm(work, { recursive: true, force: true }); throw e.status ? e : httpError(400, e.message); }
}

let defaults;
/** The self-drawn background and transition used until the user uploads their own. */
export function defaultMedia() {
  return (defaults ??= (async () => {
    const make = async (name, prepare) => { const src = path.join(ROOT, 'assets', 'default', name + '.mp4'), dir = path.join(DATA, 'cache', 'defaults', `${name}-${await hashFile(src)}`); return { dir, ...(await prepared(dir, src, prepare)) }; };
    const [background, transition] = await Promise.all([make('background', prepareBackground), make('transition', prepareTransition)]); return { background, transition };
  })().catch(e => { defaults = undefined; throw e; }));
}

/** Absolute folders and timing of the background and transition a project uses. */
export async function projectMedia(p) {
  const d = await defaultMedia(), dir = m => path.join(projectDir(p.id), 'assets', m.dir), { background: b, transition: t, music } = p.media;
  return { background: b ? dir(b) : d.background.dir, transition: t ? { dir: dir(t), inSec: t.inSec, outSec: t.outSec } : d.transition, music: music && path.join(projectDir(p.id), 'assets', music.file) };
}

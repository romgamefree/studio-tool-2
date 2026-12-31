// What both editors share: saving, the export job with its dialog, and the items of the list on the left.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { Dialog } from './ui.jsx';

export const setIn = (o, [k, ...rest], v) => { const c = Array.isArray(o) ? [...o] : { ...o }; c[k] = rest.length ? setIn(o[k], rest, v) : v; return c; };
export const mb = n => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`);
export const span = s => (s < 60 ? `${Math.round(s)} giây` : `${Math.floor(s / 60)} phút ${Math.round(s % 60)} giây`);

/** Saves half a second after the last change, one save at a time; keeps trying while the server is away. */
export function useAutosave(project, notify) {
  const rev = useRef(project.rev), latest = useRef(project), saved = useRef(project), failed = useRef(false), queue = useRef(Promise.resolve()), [, refresh] = useState(0);
  latest.current = project;
  const flush = useCallback(() => (queue.current = queue.current.catch(() => {}).then(async () => {
    while (saved.current !== latest.current) { const snap = latest.current; try { rev.current = (await api.save(snap.id, { ...snap, rev: rev.current })).rev; saved.current = snap; failed.current = false; } catch (e) { failed.current = true; throw e; } finally { refresh(n => n + 1); } }
  })), []);
  useEffect(() => {
    if (project === saved.current) return; let live = true, t;
    const attempt = (wait, first) => { t = setTimeout(() => flush().catch(e => { if (!live) return; if (first) notify('Chưa lưu được. ' + e.message, 'error'); if (!e.status) attempt(3000, false); }), wait); };
    attempt(500, true); return () => { live = false; clearTimeout(t); };
  }, [project, flush, notify]);
  useEffect(() => { const f = e => { if (saved.current !== latest.current) e.preventDefault(); }; addEventListener('beforeunload', f); return () => { removeEventListener('beforeunload', f); flush().catch(() => {}); }; }, [flush]);
  return { status: project === saved.current ? 'saved' : failed.current ? 'error' : 'saving', flush }; // derived, never set per keystroke
}

/** This project's render job. An export keeps running while its dialog is closed, so it lives in the editor. */
export function useRender(projectId, flush, onEnd) {
  const [job, setJob] = useState(null), [id, setId] = useState(null), [starting, setStarting] = useState(false), [error, setError] = useState(''), ended = useRef(onEnd);
  ended.current = onEnd;
  useEffect(() => { api.activeJob().then(j => j?.projectId === projectId && setId(j.id), () => {}); }, [projectId]);
  useEffect(() => {
    if (!id) return; let live = true, t;
    const poll = async () => {
      try { const j = await api.job(id); if (!live) return; setError(''); setJob(j); if (j.state === 'running') t = setTimeout(poll, 400); else { setId(null); ended.current(j); } }
      catch (e) { if (!live) return; if (e.status === 404) { setId(null); setJob(null); setError('Lượt xuất đã dừng vì máy chủ khởi động lại.'); } else { setError(e.message); t = setTimeout(poll, 2000); } }
    };
    poll(); return () => { live = false; clearTimeout(t); };
  }, [id]);
  const start = async o => { setError(''); setJob(null); setStarting(true); try { await flush(); setId((await api.render(projectId, o)).job); } catch (e) { setError(e.message); } setStarting(false); };
  return { job, error, start, running: starting || !!id, part: job?.totalFrames && job.phase !== 'voice' ? job.frames / job.totalFrames : 0, cancel: () => id && api.cancel(id).catch(e => setError(e.message)), clear: () => { setJob(null); setError(''); } };
}

const ICONS = { settings: 'M3 6h7m5 0h2M3 14h2m5 0h7M12.5 3.8v4.4M7.5 11.8v4.4', thumb: 'M3 4.5h14v11H3zM3.5 14l4-4.5 3 3 2-2 4 3.500', intro: 'M6.500 4v12l9.500-6z', rank: 'M3.500 16v-5h4v5m0 0V5h5v11m0 0V8.500h4V16z', outro: 'M5 17V3.500m0 .5h10l-2.500 3.500L15 11H5' };
export const Icon = ({ name }) => <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
export function SceneItem({ on, no, label, bad, onClick }) {
  const ref = useRef(null);
  useEffect(() => { if (on) ref.current.scrollIntoView({ block: 'nearest' }); }, [on]);
  return <li><button ref={ref} className={on ? 'scene on' : 'scene'} aria-current={on} onClick={onClick}><i>{no}</i><span>{label}</span>{bad && <em title={bad}>!</em>}</button></li>;
}

const PHASES = { voice: 'Đang tạo giọng đọc', sound: 'Đang tạo nhạc', scenes: 'Đang dựng cảnh', join: 'Đang ghép video' };
/** Exports the whole video, or renders one scene when `scene` is given. */
export function RenderDialog({ project, scene, render, problems, meta, onPick, onVoices, onClose }) {
  const { running, part, error } = render, job = render.job?.scene === scene ? render.job : null, single = scene !== null, [height, setHeight] = useState(1080), [files, setFiles] = useState([]), [fault, setFault] = useState(''), started = useRef(false);
  const errors = problems.filter(x => x.level === 'error' && (!single || x.scene === scene)), tips = single ? [] : problems.filter(x => x.level === 'warn');
  const begin = () => render.start(single ? { height: 720, scene } : { height });
  useEffect(() => { if (single && !errors.length && !started.current) { started.current = true; begin(); } }); // a single scene starts right away
  useEffect(() => { if (!single) api.outputs(project.id).then(setFiles, () => {}); }, [single, project.id, job?.state]);
  const status = !job ? 'Đang bắt đầu' : PHASES[job.phase] + (job.phase !== 'join' && job.total > 1 ? ` ${job.done}/${job.total}` : ''), message = fault || error || (job?.state === 'error' && job.error);

  return (
    <Dialog title={single ? 'Dựng thử cảnh' : 'Xuất video'} onClose={onClose}>
      {errors.length > 0 && <div className="errors"><b>Cần sửa trước khi xuất</b><ul>{errors.slice(0, 8).map((x, i) => <li key={i}>{x.scene ? <button className="link" onClick={() => onPick(x.scene)}>{x.message}</button> : x.message}</li>)}{errors.length > 8 && <li>và {errors.length - 8} lỗi khác</li>}</ul></div>}
      {!single && !running && job?.state !== 'done' && <div className="segments" role="radiogroup" aria-label="Độ phân giải">{[[1080, '1080p, để đăng'], [720, '720p, để xem thử']].map(([h, l]) => <button key={h} role="radio" aria-checked={height === h} onClick={() => setHeight(h)}>{l}</button>)}</div>}
      {tips.length > 0 && <div className="notice"><b>Xem lại trước khi đăng</b><ul>{tips.slice(0, 6).map((x, i) => <li key={i}><button className="link" onClick={() => onPick(x.scene)}>{x.message}</button></li>)}{tips.length > 6 && <li>và {tips.length - 6} điểm khác</li>}</ul></div>}
      {running && <div className="progress" role="status"><b>{status}</b><progress max={1} value={part} /><span>{job?.phase === 'join' ? 'Sắp xong…' : job?.left != null ? `Còn khoảng ${span(Math.max(1, job.left))}` : 'Đang tính thời gian…'}</span>{!single && <p className="hint">Bạn có thể đóng cửa sổ này và làm việc tiếp, video vẫn được dựng.</p>}</div>}
      {job?.state === 'cancelled' && <p className="hint">Đã hủy.</p>}
      {message && <p className="error" role="alert">{message}{job?.setup && <> <button className="link" onClick={onVoices}>Cấu hình giọng đọc</button></>}</p>}
      {job?.state === 'done' && single && <video className="player" src={job.result.url} controls autoPlay />}
      {job?.state === 'done' && !single && <><p><b>Xong.</b> Video dài {span(job.result.seconds)}, {mb(job.result.size)}, dựng trong {span(job.elapsed / 1000)}{job.cached ? `, dùng lại ${job.cached} cảnh không đổi` : ''}.</p><video className="player" src={`/files/p/${project.id}/output/${job.result.video}`} controls /></>}
      {!single && files.length > 0 && <div className="files"><div className="row"><b>Đã xuất</b>{meta.mac && <button className="link" onClick={() => api.reveal(project.id).catch(e => setFault(e.message))}>Mở thư mục</button>}</div><ul>{files.slice(0, 12).map(f => <li key={f.name}><a href={f.url + '?download'}>{f.name}</a><span>{mb(f.size)}</span></li>)}</ul></div>}
      <footer>{running ? <button className="ghost danger" onClick={render.cancel}>Hủy</button> : <><button className="ghost" onClick={onClose}>Đóng</button>{(!single || job?.state !== 'done') && <button className="primary" disabled={errors.length > 0} onClick={begin}>{job?.state === 'done' ? 'Xuất lại' : single ? 'Dựng lại' : 'Bắt đầu xuất'}</button>}</>}</footer>
    </Dialog>
  );
}

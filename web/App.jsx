import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CSV_TEMPLATE, decodeText, matchImageName, MAX_QUESTIONS, newQuestion, questionsFromCsv, sceneList, uid, validateProject } from '../shared/model.js';
import { api, uploadImage } from './api.js';
import { Icon, RenderDialog, SceneItem, setIn, useAutosave, useRender } from './editing.jsx';
import { IntroPanel, OutroPanel, QuestionPanel, RankPanel, SettingsPanel, ThumbPanel } from './Panels.jsx';
import { ScenePreview, ThumbPreview } from './Preview.jsx';
import { DeleteButton, Dialog } from './ui.jsx';
import { VoiceDialog } from './Voices.jsx';
import WallEditor from './wall/WallEditor.jsx';


export default function App() {
  const [id, setId] = useState(() => location.hash.slice(1)), [toast, setToast] = useState(null), timer = useRef(0);
  const notify = useCallback((message, kind = 'info', action) => { clearTimeout(timer.current); setToast({ message, kind, action }); if (kind !== 'stay') timer.current = setTimeout(() => setToast(null), action || kind === 'error' ? 8000 : 3500); }, []);
  useEffect(() => { const f = () => setId(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return (<>
    {id ? <Loader key={id} id={id} notify={notify} /> : <Home notify={notify} />}
    {toast && <div className={`toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}><span>{toast.message}</span>{toast.action && <button className="link" onClick={() => { toast.action.run(); setToast(null); }}>{toast.action.label}</button>}<button className="ghost" aria-label="Đóng thông báo" onClick={() => setToast(null)}>×</button></div>}
  </>);
}

// ---------- project list ----------
const KINDS = {
  quiz: ['Đố vui', 'Video đố vui', 'Câu hỏi, ảnh minh họa, đếm giờ, đáp án và giọng đọc.'],
  wall: ['Vượt tường', 'Video vượt tường', 'Bức tường khoét hình người bay tới theo nhạc, người xem tạo dáng cho lọt. Không cần giọng đọc.'],
};
function Home({ notify }) {
  const [list, setList] = useState(null), [name, setName] = useState(''), [kind, setKind] = useState('quiz'), [voices, setVoices] = useState(false);
  const load = useCallback(() => api.projects().then(setList, e => { setList([]); notify(e.message, 'error'); }), [notify]);
  useEffect(() => { load(); }, [load]);
  const act = f => async () => { try { await f(); await load(); } catch (e) { notify(e.message, 'error'); } };
  const create = async e => { e.preventDefault(); try { location.hash = (await api.create(name.trim() || KINDS[kind][1], kind)).id; } catch (x) { notify(x.message, 'error'); } };
  return (<>
    <main className="home"><h1>Xưởng video</h1><p>Soạn nội dung, xem trước, rồi xuất thành video hoàn chỉnh kèm thumbnail.</p>
      <div className="segments" role="radiogroup" aria-label="Loại video">{Object.entries(KINDS).map(([k, [label]]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>{label}</button>)}</div>
      <p className="hint">{KINDS[kind][2]}</p>
      <form onSubmit={create}><input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Tên video mới" aria-label="Tên video mới" maxLength={120} /><button>Tạo video</button></form>
      {list && !list.length && <p className="hint">Chưa có video nào. Video mới có sẵn nội dung mẫu để bạn thử.</p>}
      <ul>{list?.map(p => <li key={p.id}><a href={`#${p.id}`}><b>{p.name}</b><span>{p.type === 'wall' ? `Vượt tường · ${p.walls} tường` : `Đố vui · ${p.questions} câu`} · sửa {new Date(p.updatedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</span></a><button className="ghost" onClick={act(() => api.duplicate(p.id))}>Nhân đôi</button><DeleteButton onConfirm={act(() => api.remove(p.id))} /></li>)}</ul>
      <button className="link" onClick={() => setVoices(true)}>Cấu hình giọng đọc</button>
    </main>
    {voices && <VoiceDialog onClose={() => setVoices(false)} />}
  </>);
}

// ---------- editor ----------
function Loader({ id, notify }) {
  const [data, setData] = useState(null), [error, setError] = useState('');
  useEffect(() => { Promise.all([api.project(id), api.meta()]).then(([project, meta]) => setData({ project, meta }), e => setError(e.message)); }, [id]);
  const refresh = useCallback(() => api.meta().then(meta => setData(d => ({ ...d, meta: { ...meta, version: (d.meta.version ?? 0) + 1 } })), e => notify(e.message, 'error')), [notify]);
  if (error) return <main className="home"><h1>Không mở được</h1><p>{error}</p><a href="#">Về danh sách video</a></main>;
  return data ? data.project.type === 'wall' ? <WallEditor {...data} notify={notify} /> : <Editor {...data} refresh={refresh} notify={notify} /> : <main className="home"><p className="hint">Đang mở…</p></main>;
}


function Editor({ project: initial, meta, refresh, notify }) {
  const [p, setP] = useState(initial), [sel, setSel] = useState(() => initial.questions[0]?.id ?? 'settings'), [dialog, setDialog] = useState(null), { status, flush } = useAutosave(p, notify);
  const set = useCallback((path, v) => setP(o => setIn(o, path, v)), []), problems = useMemo(() => validateProject(p), [p]), scenes = sceneList(p), index = p.questions.findIndex(q => q.id === sel), images = useRef(null);
  const scene = scenes.find(s => s.id === sel), view = scene || sel === 'thumb' || sel === 'settings' ? sel : 'settings', shown = scene ?? scenes[0];
  useEffect(() => { document.title = `${p.name} · Xưởng video`; return () => { document.title = 'Xưởng video'; }; }, [p.name]);
  const openExport = () => setDialog({ kind: 'export' }), openVoices = want => setDialog({ kind: 'voices', want });
  const render = useRender(p.id, flush, j => {
    if (dialog || j.scene) return;
    if (j.state === 'done') notify('Đã xuất xong video.', 'stay', { label: 'Xem', run: openExport }); else if (j.state === 'error') notify('Xuất video bị lỗi.', 'error', { label: 'Xem lỗi', run: openExport });
  });
  const closeRender = () => { if (dialog.kind === 'scene') render.cancel(); if (dialog.kind === 'scene' || !render.running) render.clear(); setDialog(null); };

  const actions = {
    add: () => { const q = newQuestion(); setP(o => ({ ...o, questions: [...o.questions, q] })); setSel(q.id); },
    copy: i => { const q = { ...p.questions[i], id: uid() }; setP(o => ({ ...o, questions: o.questions.toSpliced(i + 1, 0, q) })); setSel(q.id); },
    move: (i, d) => setP(o => { const a = [...o.questions]; [a[i], a[i + d]] = [a[i + d], a[i]]; return { ...o, questions: a }; }),
    remove: i => { const q = p.questions[i]; setSel((p.questions[i + 1] ?? p.questions[i - 1])?.id ?? 'settings'); setP(o => ({ ...o, questions: o.questions.filter(x => x.id !== q.id) })); notify(`Đã xóa câu ${i + 1}.`, 'info', { label: 'Hoàn tác', run: () => { setP(o => ({ ...o, questions: o.questions.toSpliced(i, 0, q) })); setSel(q.id); } }); },
  };
  const importQuestions = (qs, replace) => {
    const old = p.questions, added = qs.slice(0, MAX_QUESTIONS - (replace ? 0 : old.length)), ids = new Set(added.map(q => q.id)), cut = added.length < qs.length ? ` Một video chứa tối đa ${MAX_QUESTIONS} câu nên ${qs.length - added.length} câu bị bỏ lại.` : '';
    setDialog(null); if (!added.length) return notify(cut.trim(), 'error');
    setP(o => ({ ...o, questions: replace ? added : [...o.questions, ...added] })); setSel(added[0].id);
    notify((replace ? `Đã thay bằng ${added.length} câu hỏi mới.` : `Đã thêm ${added.length} câu hỏi.`) + cut, 'info', { label: 'Hoàn tác', run: () => { setP(o => ({ ...o, questions: replace ? old : o.questions.filter(q => !ids.has(q.id)) })); setSel(cur => (ids.has(cur) ? old[0]?.id ?? 'settings' : cur)); } });
  };
  const bulk = async files => {
    const jobs = [...files].map(f => ({ f, m: matchImageName(f.name) })), good = jobs.filter(j => j.m && p.questions[j.m.index]), bad = jobs.length - good.length; let done = 0; const failed = [];
    for (const { f, m } of good) { notify(`Đang tải ảnh ${++done}/${good.length}…`); const qid = p.questions[m.index].id; try { const a = await uploadImage(p.id, 'image', f); setP(o => ({ ...o, questions: o.questions.map(q => (q.id === qid ? { ...q, [m.slot]: a } : q)) })); } catch { failed.push(f.name); } }
    const lost = bad + failed.length; notify(`Đã gắn ${good.length - failed.length} ảnh.` + (lost ? ` ${lost} ảnh chưa gắn được: đặt tên theo số câu, ví dụ 12.jpg và 12-dap-an.jpg.` : ''), lost ? 'error' : 'info');
  };
  const props = { project: p, set, notify, flush, meta, openVoices, want: dialog?.want };
  const item = (id, no, label, bad) => <SceneItem key={id} on={id === view} no={no} label={label} bad={bad} onClick={() => setSel(id)} />;

  return (
    <div className="editor">
      <header className="top"><a href="#" className="back">Tất cả video</a><input className="title" type="text" value={p.name} maxLength={120} aria-label="Tên video" onChange={e => set(['name'], e.target.value)} /><span className={`status ${status}`} role="status">{{ saved: 'Đã lưu', saving: 'Đang lưu…', error: 'Chưa lưu được' }[status]}</span><button className="primary" onClick={openExport}>{render.running && !render.job?.scene ? `Đang xuất ${Math.floor(render.part * 100)}%` : 'Xuất video'}</button></header>
      <nav aria-label="Các phần của video">
        <ul>{item('settings', <Icon name="settings" />, 'Cài đặt chung')}{item('thumb', <Icon name="thumb" />, 'Thumbnail')}</ul>
        <div className="group"><b>Cảnh</b><span>{p.questions.length} câu hỏi</span></div>
        <ul className="scenes">{scenes.map(s => { const q = s.kind === 'question' && p.questions.find(x => x.id === s.id), bad = problems.find(x => x.scene === s.id && x.level === 'error')?.message; return item(s.id, q ? s.label.slice(4) : <Icon name={s.kind} />, q ? q.text || <em className="blank">Chưa có câu hỏi</em> : s.label, bad); })}</ul>
        <div className="adders"><button onClick={actions.add}>Thêm câu hỏi</button><button className="ghost" onClick={() => setDialog({ kind: 'csv' })}>Nhập từ CSV hoặc Excel</button><button className="ghost" onClick={() => images.current.click()} disabled={!p.questions.length}>Gắn ảnh hàng loạt</button><input ref={images} type="file" accept="image/*" multiple hidden onChange={e => { bulk(e.target.files); e.target.value = ''; }} /></div>
      </nav>
      <main>{view === 'thumb' ? <ThumbPreview project={p} /> : shown ? <ScenePreview project={p} sceneId={shown.id} meta={meta} busy={render.running} onRender={() => setDialog({ kind: 'scene', scene: shown.id })} onVoices={() => openVoices()} /> : <p className="hint empty">Thêm một câu hỏi để xem trước.</p>}</main>
      <aside key={view}>{view === 'settings' ? <SettingsPanel {...props} /> : view === 'thumb' ? <ThumbPanel {...props} /> : view === 'intro' ? <IntroPanel {...props} /> : view === 'rank' ? <RankPanel {...props} /> : view === 'outro' ? <OutroPanel {...props} /> : <QuestionPanel {...props} index={index} actions={actions} note={problems.find(x => x.scene === sel && x.level === 'warn')?.message} />}</aside>
      {dialog?.kind === 'voices' && <VoiceDialog onChange={refresh} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'csv' && <CsvDialog onClose={() => setDialog(null)} onImport={importQuestions} />}
      {(dialog?.kind === 'export' || dialog?.kind === 'scene') && <RenderDialog project={p} scene={dialog.scene ?? null} render={render} problems={problems} meta={meta} onPick={id => { setSel(id); setDialog(null); }} onVoices={() => { closeRender(); openVoices(); }} onClose={closeRender} />}
    </div>
  );
}

// ---------- dialogs ----------
function CsvDialog({ onClose, onImport }) {
  const [text, setText] = useState(''), result = useMemo(() => (text.trim() ? questionsFromCsv(text) : null), [text]), template = useMemo(() => URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' })), []);
  const read = async f => f && setText(decodeText(await f.arrayBuffer()));
  return (
    <Dialog title="Nhập câu hỏi" onClose={onClose}>
      <p>Chọn file CSV, hoặc chép các ô từ Excel / Google Sheets rồi dán vào khung dưới. Dòng đầu là tên cột: <code>cau_hoi, a, b, c, d, dap_an, loi_doc_dap_an</code>.</p>
      <div className="row"><label className="filebtn">Chọn file CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={e => { read(e.target.files[0]); e.target.value = ''; }} /></label><a href={template} download="mau-cau-hoi.csv">Tải file mẫu</a></div>
      <textarea rows={8} value={text} onChange={e => setText(e.target.value)} aria-label="Dữ liệu câu hỏi" placeholder={'cau_hoi,a,b,c,d,dap_an\nHành tinh nào lớn nhất?,Sao Mộc,Sao Thổ,Trái Đất,,A'} spellCheck={false} />
      {result && <div className="result" role="status"><b>{result.questions.length} câu hợp lệ</b>{result.errors.length > 0 && <ul className="errors">{result.errors.slice(0, 6).map(e => <li key={e}>{e}</li>)}{result.errors.length > 6 && <li>và {result.errors.length - 6} dòng lỗi khác</li>}</ul>}</div>}
      <footer><button className="ghost" disabled={!result?.questions.length} onClick={() => onImport(result.questions, true)}>Thay toàn bộ câu hiện có</button><button className="primary" disabled={!result?.questions.length} onClick={() => onImport(result.questions, false)}>Thêm vào cuối</button></footer>
    </Dialog>
  );
}

// Editor of a wall video: the list of walls on the left, a live preview with its music, the choices on the right.
// The preview is drawn by the same code that draws the exported video, only smaller.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { uid } from '../../shared/model.js';
import { createEngine, LOOKS, W } from '../../shared/wall/engine.js';
import { BEAT, DUO, FPS, LOOK_NAMES, MAX_ROUNDS, plan, posterOf, randomRounds, SOLO, soundKey, TEXT_LABELS, themeNames, thumbIndex, validateWall, wallNames } from '../../shared/wall/model.js';
import { drawFigure, figure, fit, SHAPES } from '../../shared/wall/poses.js';
import { api } from '../api.js';
import { Icon, RenderDialog, SceneItem, setIn, span, useAutosave, useRender } from '../editing.jsx';
import { Range, Text, Toggle } from '../Panels.jsx';
import { Dialog } from '../ui.jsx';

const PW = 1280, PH = 720;
const engine = createEngine((w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), PW / W);
const fontReady = document.fonts.load('40px BV', 'A').then(() => engine.forget(), () => {}); // walls cut out before the font arrived are built again

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const KINDS = [['solo', '1 người'], ['coop', 'Phối hợp'], ['versus', 'Đối kháng']];
const roundLabel = r => (r.mode === 'solo' ? `1 người · ${SOLO[r.pose]}` : r.mode === 'coop' ? `Phối hợp · ${DUO[r.shape]}` : `Đối kháng · ${SOLO[r.poses[0]]} / ${SOLO[r.poses[1]]}`);
const wallPaint = look => k => { const [a, b] = LOOKS[look].paint.wall(k); return `linear-gradient(135deg, ${a}, ${b})`; };
const themePaint = look => k => { const [a, b, c] = LOOKS[look].paint.theme(k); return `radial-gradient(circle at 50% 62%, ${a}, ${b} 58%, ${c})`; };
/** Seconds of a video with `n` walls. */
const lengthOf = (n, howto) => plan({ howto, rounds: Array.from({ length: n }, () => ({})) }).seconds;

// ---------- preview ----------
function WallPreview({ project, focus, marks }) {
  const p = useMemo(() => plan(project), [project]), key = soundKey(project), canvas = useRef(null), audio = useRef(null), latest = useRef(null), now = useRef(0), shown = useRef(-1), loop = useRef(null);
  const [time, setTimeState] = useState(0), [playing, setPlaying] = useState(false), [sound, setSound] = useState({});
  latest.current = { show: project, plan: p, url: sound.url }; // the frame loop always sees the newest edit

  useEffect(() => { // the music of this length, asked for a moment after the list stopped changing
    let on = true; setSound({});
    const t = setTimeout(() => api.wallSound(project.howto, project.rounds.length, project.look).then(r => on && setSound({ url: r.url }), e => on && setSound({ error: e.message })), 700);
    return () => { on = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line

  const setTime = useCallback(t => { if (t !== shown.current) { shown.current = t; setTimeState(t); } }, []);
  const paint = useCallback(t => { const x = canvas.current?.getContext('2d'), { show, plan: q } = latest.current; if (x) engine.frame(x, Math.max(0, Math.min(q.frames - 1, Math.floor(t * FPS + 1e-6))), show, q); }, []);
  const stop = useCallback(() => { const me = loop.current; loop.current = null; if (me) cancelAnimationFrame(me.raf); audio.current?.pause(); setPlaying(false); }, []);
  const seek = useCallback(t => { stop(); now.current = t; setTime(t); paint(t); }, [stop, paint, setTime]);

  useEffect(() => stop, [key, stop]); // another length: the music no longer fits
  useEffect(() => { if (focus) seek(Math.min(focus.time, p.seconds - .04)); }, [focus?.key]); // eslint-disable-line
  useEffect(() => { // redraw after any edit; while playing the loop does it
    if (!loop.current) { now.current = Math.min(now.current, p.seconds - .04); setTime(now.current); paint(now.current); }
    let on = true; fontReady.then(() => on && !loop.current && paint(now.current)); return () => { on = false; };
  }, [project, p, paint, setTime]);

  // The sound is the clock whenever it runs; its time moves in steps, so the loop fills in between. Without sound
  // (still being made, or refused by the browser) the picture runs on the computer's clock, and the sound joins when it can.
  const play = () => {
    const a = audio.current, end = () => latest.current.plan.seconds, from = now.current >= end() - .2 ? 0 : now.current, me = { raf: 0, base: performance.now() / 1000 - from, starts: 0, again: 0, heard: -1, at: 0 };
    loop.current = me; setPlaying(true);
    const tick = () => {
      if (loop.current !== me) return; const P = performance.now() / 1000; let t = P - me.base;
      if (latest.current.url) {
        if (a.paused && !a.ended && me.starts < 4 && P >= me.again) { me.starts++; me.again = P + 1; try { a.currentTime = t; } catch { /* not loaded yet */ } a.play().catch(() => {}); } // start, join, or pick up after the browser paused it; refused four times, the picture goes on without sound
        if (!a.paused && !a.seeking && a.readyState > 2) { if (a.currentTime !== me.heard) { me.heard = a.currentTime; me.at = P; } t = me.heard + Math.min(.12, P - me.at); me.base = P - t; }
      }
      if (t >= end() || (latest.current.url && a.ended)) { stop(); now.current = end() - .04; setTime(now.current); paint(now.current); return; }
      now.current = t; paint(t); if (P - (me.told ?? 0) > .09) { me.told = P; setTime(t); } me.raf = requestAnimationFrame(tick);
    };
    tick(); // inside the click, so the browser lets the sound start
  };

  return (
    <section className="preview" aria-label="Xem trước">
      <div className="stage"><canvas ref={canvas} width={PW} height={PH} /></div>
      <audio ref={audio} src={sound.url} preload="auto" />
      <div className="transport">
        <button className="play" onClick={() => (playing ? stop() : play())}>{playing ? 'Dừng' : 'Phát'}</button>
        <input type="range" min={0} max={p.seconds} step={0.01} value={Math.min(time, p.seconds)} onChange={e => seek(+e.target.value)} aria-label="Vị trí trong video" />
        <span className="time">{clock(time)} / {clock(p.seconds)}</span>
      </div>
      <div className="jumps">
        {marks.map(([label, t]) => <button key={label} className="ghost" onClick={() => seek(t)}>{label}</button>)}
        <span className="hint">{sound.url ? 'Hình và nhạc ở đây giống video xuất ra.' : sound.error ? '' : 'Đang tạo nhạc cho độ dài này…'}</span>
      </div>
      {sound.error && <p className="error" role="alert">Chưa tạo được nhạc nên bản xem trước không có tiếng. {sound.error}</p>}
    </section>
  );
}

function ThumbPreview({ project }) {
  const big = useRef(null), small = useRef(null);
  useEffect(() => {
    let on = true;
    const paint = () => { if (!on || !big.current) return; engine.thumb(big.current.getContext('2d'), project, thumbIndex(project)); const x = small.current.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, 336, 189); x.drawImage(big.current, 0, 0, 336, 189); };
    paint(); fontReady.then(paint); return () => { on = false; };
  }, [project]);
  return (
    <section className="preview" aria-label="Xem trước thumbnail">
      <div className="stage"><canvas ref={big} width={PW} height={PH} /></div>
      <div className="small-thumb"><div className="stage"><canvas ref={small} width={336} height={189} /></div><span className="hint">Cỡ nhỏ như trên điện thoại. Chữ vẫn phải đọc được ở cỡ này.</span></div>
    </section>
  );
}

// ---------- choices ----------
function PoseIcon({ name, duo, flipped }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, x = c.getContext('2d'), f = figure(duo ? SHAPES[name] : [{ pose: name, x: 0, flip: flipped }]), t = fit(f, 6, 6, c.width - 12, c.height - 12, c.height - 12);
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#1b1464'; drawFigure(x, f, t.ox, t.oy, t.k);
  }, [name, duo, flipped]);
  return <canvas ref={ref} width={duo ? 200 : 132} height={120} aria-hidden="true" />;
}

function PosePicker({ label, names, value, onChange, duo, flipped }) {
  return (
    <div className="field"><span className="label">{label}<output>{names[value]}</output></span>
      <div className={duo ? 'poses duo' : 'poses'} role="radiogroup" aria-label={label}>
        {Object.entries(names).map(([k, n]) => <button key={k} role="radio" aria-checked={k === value} aria-label={n} title={n} className={k === value ? 'pose on' : 'pose'} onClick={() => onChange(k)}><PoseIcon name={k} duo={duo} flipped={flipped} /></button>)}
      </div>
    </div>
  );
}

function Swatches({ label, names, value, onChange, paint }) {
  return (
    <div className="field"><span className="label">{label}<output>{names[value]}</output></span>
      <div className="swatches" role="radiogroup" aria-label={label}>{Object.entries(names).map(([k, n]) => <button key={k} role="radio" aria-checked={k === value} aria-label={n} title={n} className={k === value ? 'swatch on' : 'swatch'} style={{ background: paint(k) }} onClick={() => onChange(k)} />)}</div>
    </div>
  );
}

function RoundPanel({ project, index, set, actions }) {
  const r = project.rounds[index], at = k => ['rounds', index, k];
  return (<>
    <header><h2>Tường {index + 1}</h2>
      <div className="tools">
        <button className="ghost" onClick={() => actions.move(index, -1)} disabled={index === 0} aria-label="Chuyển lên">↑</button>
        <button className="ghost" onClick={() => actions.move(index, 1)} disabled={index === project.rounds.length - 1} aria-label="Chuyển xuống">↓</button>
        <button className="ghost" onClick={() => actions.copy(index)} disabled={project.rounds.length >= MAX_ROUNDS}>Nhân đôi</button>
        <button className="ghost danger" onClick={() => actions.remove(index)}>Xóa</button>
      </div>
    </header>
    <div className="field"><span className="label">Kiểu chơi</span>
      <div className="segments" role="radiogroup" aria-label="Kiểu chơi">{KINDS.map(([k, l]) => <button key={k} role="radio" aria-checked={r.mode === k} onClick={() => set(at('mode'), k)}>{l}</button>)}</div>
    </div>
    {r.mode === 'solo' && <><PosePicker label="Dáng" names={SOLO} value={r.pose} flipped={r.flip} onChange={k => set(at('pose'), k)} /><Toggle label="Lật trái sang phải" value={r.flip} onChange={b => set(at('flip'), b)} /></>}
    {r.mode === 'coop' && <PosePicker label="Dáng của hai người" names={DUO} value={r.shape} duo onChange={k => set(at('shape'), k)} />}
    {r.mode === 'versus' && <>
      <PosePicker label="Dáng người bên trái (P1)" names={SOLO} value={r.poses[0]} onChange={k => set(at('poses'), [k, r.poses[1]])} />
      <PosePicker label="Dáng người bên phải (P2)" names={SOLO} value={r.poses[1]} onChange={k => set(at('poses'), [r.poses[0], k])} />
      <p className="hint">Kiểu đối kháng chia đôi màn hình. Màu tường và sân khấu của hai bên đi theo phong cách hình ảnh, không chọn riêng được.</p>
    </>}
    {r.mode !== 'versus' && <>
      <Swatches label="Màu tường" names={wallNames(project.look)} value={r.wall} onChange={k => set(at('wall'), k)} paint={wallPaint(project.look)} />
      <Swatches label="Sân khấu" names={themeNames(project.look)} value={r.theme} onChange={k => set(at('theme'), k)} paint={themePaint(project.look)} />
    </>}
  </>);
}

function SettingsPanel({ project, set }) {
  const t = project.text;
  return (<>
    <header><h2>Cài đặt chung</h2></header>
    <div className="field"><label htmlFor="lk">Phong cách hình ảnh</label>
      <select id="lk" value={project.look} onChange={e => set(['look'], e.target.value)}>{Object.entries(LOOK_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      <p className="hint">Đổi cả sân khấu, bức tường, chữ và nhạc. Dáng, nhịp và thứ tự tường giữ nguyên.</p></div>
    <h3>Tên chương trình</h3>
    <Text label="Dòng trên" max={16} value={project.title[0]} onChange={s => set(['title', 0], s)} />
    <Text label="Dòng dưới" max={16} value={project.title[1]} onChange={s => set(['title', 1], s)} hint="Hai dòng này được khoét trên bức tường mở đầu và in lên thumbnail." />
    <Text label="Dòng phụ" max={40} value={project.sub} onChange={s => set(['sub'], s)} />
    <Swatches label="Sân khấu lúc mở đầu và kết thúc" names={themeNames(project.look)} value={project.theme} onChange={k => set(['theme'], k)} paint={themePaint(project.look)} />
    <h3>Các phần trong video</h3>
    <Toggle label="Hướng dẫn cách chơi" value={project.howto} onChange={b => set(['howto'], b)} />
    <p className="hint">Mỗi bức tường dài 9,4 giây: cảnh báo, hiện dáng, đếm 3-2-1, rồi tường bay tới. Phần mở đầu và kết thúc luôn có.</p>
    <details><summary>Chữ trên video</summary>
      <p className="hint">Đổi các chữ này nếu kênh của bạn dùng ngôn ngữ khác.</p>
      {Object.entries(TEXT_LABELS).map(([k, label]) => <Text key={k} label={label} max={28} value={t[k]} onChange={s => set(['text', k], s)} />)}
      <Text label="Lời khen sau mỗi tường" rows={5} value={t.praise.join('\n')} onChange={s => set(['text', 'praise'], s.split('\n').slice(0, 8).map(l => l.slice(0, 24)))} hint="Mỗi dòng một câu, tối đa 8 câu, lần lượt theo từng tường. Để trống thì không hiện lời khen." />
    </details>
  </>);
}

function ThumbPanel({ project, set, flush, notify }) {
  const [busy, setBusy] = useState(false), [file, setFile] = useState(null);
  const save = async () => { setBusy(true); try { await flush(); setFile(await api.thumbnail(project.id)); } catch (e) { notify(e.message, 'error'); } setBusy(false); };
  return (<>
    <header><h2>Thumbnail</h2></header>
    {project.rounds.length > 0 && <div className="field"><label htmlFor="tw">Bức tường trên thumbnail</label>
      <select id="tw" value={thumbIndex(project)} onChange={e => set(['thumb', 'round'], +e.target.value)}>{project.rounds.map((r, i) => <option key={r.id} value={i}>{i + 1}. {roundLabel(r)}</option>)}</select></div>}
    <p className="hint">Tên chương trình lấy từ cài đặt chung. Nhãn ở dưới là số người chơi của bức tường được chọn.</p>
    <button onClick={save} disabled={busy}>{busy ? 'Đang xuất…' : 'Xuất ảnh thumbnail'}</button>
    {file && <p className="hint">Đã xuất. <a href={file.url + '?download'}>Tải {file.name}</a></p>}
  </>);
}

function QuickDialog({ project, onClose, onMake }) {
  const [n, setN] = useState(19), [mode, setMode] = useState('mix'), room = MAX_ROUNDS - project.rounds.length;
  return (
    <Dialog title="Tạo nhanh danh sách tường" onClose={onClose}>
      <p>Chọn số tường và kiểu chơi. Dáng và màu được chọn ngẫu nhiên, hai tường liền nhau không trùng dáng hay màu. Sau đó bạn vẫn sửa được từng tường.</p>
      <Range label="Số tường" min={3} max={MAX_ROUNDS} value={n} onChange={setN} show={v => `${v} tường · video dài ${span(lengthOf(v, project.howto))}`} />
      <div className="segments" role="radiogroup" aria-label="Kiểu chơi">{[['mix', 'Cả ba kiểu'], ...KINDS].map(([k, l]) => <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
      <footer><button className="ghost" disabled={room < 1} onClick={() => onMake(randomRounds(Math.min(n, room), mode), false)}>Thêm vào cuối</button><button className="primary" onClick={() => onMake(randomRounds(n, mode), true)}>Thay toàn bộ danh sách</button></footer>
    </Dialog>
  );
}

// ---------- editor ----------
export default function WallEditor({ project: initial, meta, notify }) {
  const [p, setP] = useState(initial), [sel, setSel] = useState(() => initial.rounds[0]?.id ?? 'settings'), [dialog, setDialog] = useState(null), { status, flush } = useAutosave(p, notify);
  const set = useCallback((path, v) => setP(o => setIn(o, path, v)), []), problems = useMemo(() => validateWall(p), [p]), timing = useMemo(() => plan(p), [p]);
  const index = p.rounds.findIndex(r => r.id === sel), view = index >= 0 ? 'round' : sel === 'thumb' ? 'thumb' : 'settings', full = p.rounds.length >= MAX_ROUNDS;
  useEffect(() => { document.title = `${p.name} · Xưởng video`; return () => { document.title = 'Xưởng video'; }; }, [p.name]);
  const openExport = () => setDialog('export');
  const render = useRender(p.id, flush, j => {
    if (dialog) return;
    if (j.state === 'done') notify('Đã xuất xong video.', 'stay', { label: 'Xem', run: openExport }); else if (j.state === 'error') notify('Xuất video bị lỗi.', 'error', { label: 'Xem lỗi', run: openExport });
  });
  const closeRender = () => { if (!render.running) render.clear(); setDialog(null); };

  const actions = {
    add: () => { // like the wall before it, with another pose and colour
      const last = p.rounds.at(-1); let r; for (let i = 0; i < 8; i++) { [r] = randomRounds(1, last?.mode ?? 'solo'); if (!last || (r.pose !== last.pose && r.shape !== last.shape && r.wall !== last.wall && r.poses[0] !== last.poses[0])) break; }
      if (last) r.theme = last.theme; setP(o => ({ ...o, rounds: [...o.rounds, r] })); setSel(r.id);
    },
    copy: i => { const r = { ...p.rounds[i], id: uid() }; setP(o => ({ ...o, rounds: o.rounds.toSpliced(i + 1, 0, r) })); setSel(r.id); },
    move: (i, d) => setP(o => { const a = [...o.rounds]; [a[i], a[i + d]] = [a[i + d], a[i]]; return { ...o, rounds: a }; }),
    remove: i => { const r = p.rounds[i]; setSel((p.rounds[i + 1] ?? p.rounds[i - 1])?.id ?? 'settings'); setP(o => ({ ...o, rounds: o.rounds.filter(x => x.id !== r.id) })); notify(`Đã xóa tường ${i + 1}.`, 'info', { label: 'Hoàn tác', run: () => { setP(o => ({ ...o, rounds: o.rounds.toSpliced(i, 0, r) })); setSel(r.id); } }); },
  };
  const make = (list, replace) => {
    const old = p.rounds; setDialog(null); setP(o => ({ ...o, rounds: replace ? list : [...o.rounds, ...list] })); setSel(list[0].id);
    notify(replace ? `Đã thay bằng ${list.length} tường mới.` : `Đã thêm ${list.length} tường.`, 'info', { label: 'Hoàn tác', run: () => { setP(o => ({ ...o, rounds: old })); setSel(old[0]?.id ?? 'settings'); } });
  };

  const part = view === 'round' ? timing.parts.find(q => q.kind === 'round' && q.i === index) : timing.parts[0], focus = { key: view === 'round' ? sel : 'title', time: posterOf(part) };
  const marks = view === 'round' ? [['Đầu tường này', (part.at + 1.2) * BEAT], ['Lúc hiện dáng', (part.at + 9) * BEAT], ['Lúc tường tới gần', posterOf(part)]]
    : [['Mở đầu', posterOf(timing.parts[0])], ...(p.howto ? [['Hướng dẫn', posterOf(timing.parts[1])]] : []), ['Kết thúc', posterOf(timing.parts.at(-1))]];
  const props = { project: p, set, notify, flush };
  const item = (id, no, label) => <SceneItem key={id} on={id === (view === 'round' ? sel : view)} no={no} label={label} onClick={() => setSel(id)} />;

  return (
    <div className="editor">
      <header className="top"><a href="#" className="back">Tất cả video</a><input className="title" type="text" value={p.name} maxLength={120} aria-label="Tên video" onChange={e => set(['name'], e.target.value)} /><span className={`status ${status}`} role="status">{{ saved: 'Đã lưu', saving: 'Đang lưu…', error: 'Chưa lưu được' }[status]}</span><button className="primary" onClick={openExport}>{render.running ? `Đang xuất ${Math.floor(render.part * 100)}%` : 'Xuất video'}</button></header>
      <nav aria-label="Các phần của video">
        <ul>{item('settings', <Icon name="settings" />, 'Cài đặt chung')}{item('thumb', <Icon name="thumb" />, 'Thumbnail')}</ul>
        <div className="group"><b>Tường</b><span>{p.rounds.length} tường · {span(timing.seconds)}</span></div>
        <ul className="scenes">{p.rounds.map((r, i) => item(r.id, i + 1, roundLabel(r)))}</ul>
        <div className="adders"><button onClick={actions.add} disabled={full}>Thêm tường</button><button className="ghost" onClick={() => setDialog('quick')}>Tạo nhanh cả danh sách</button></div>
      </nav>
      <main>{view === 'thumb' ? <ThumbPreview project={p} /> : <WallPreview project={p} focus={focus} marks={marks} />}</main>
      <aside key={view === 'round' ? sel : view}>{view === 'round' ? <RoundPanel {...props} index={index} actions={actions} /> : view === 'thumb' ? <ThumbPanel {...props} /> : <SettingsPanel {...props} />}</aside>
      {dialog === 'quick' && <QuickDialog project={p} onClose={() => setDialog(null)} onMake={make} />}
      {dialog === 'export' && <RenderDialog project={p} scene={null} render={render} problems={problems} meta={meta} onPick={id => { setSel(id ?? 'settings'); setDialog(null); }} onVoices={() => {}} onClose={closeRender} />}
    </div>
  );
}

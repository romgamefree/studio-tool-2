// Setting up the sources of voices: one card per source. What is entered here applies to every video.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { api } from './api.js';
import { DeleteButton, Dialog } from './ui.jsx';

export function VoiceDialog({ onChange, onClose }) {
  return (
    <Dialog title="Cấu hình giọng đọc" onClose={onClose}>
      <p className="hint">Dùng chung cho mọi video. Khóa và token chỉ lưu trên máy này.</p>
      <LocalCard onChange={onChange} />
      <ModalCard onChange={onChange} />
      <GoogleCard onChange={onChange} />
    </Dialog>
  );
}

/** What the server says about a source. `run` sends a change and shows its answer; `onChange` then refreshes the lists of voices. */
function useSource(id, onChange) {
  const [info, setInfo] = useState(null), [working, setWorking] = useState(true), [error, setError] = useState(''), changed = useRef(onChange);
  changed.current = onChange;
  const run = useCallback(async (request, change = true) => {
    setWorking(true); setError('');
    try { setInfo(await request); if (change) changed.current?.(); return true; } catch (e) { setError(e.message); return false; } finally { setWorking(false); }
  }, []);
  useEffect(() => { run(api.source(id), false); }, [id, run]);
  useEffect(() => { // follow an installation until it ends
    if (info?.state !== 'busy') return; let live = true;
    const t = setTimeout(() => api.source(id).then(next => { if (!live) return; setInfo(next); if (next.state !== 'busy') changed.current?.(); }, () => live && setInfo(i => ({ ...i }))), 1000);
    return () => { live = false; clearTimeout(t); };
  }, [id, info]);
  return { info, working, error, run };
}

const STATES = { ready: 'Sẵn sàng', setup: 'Chưa cấu hình', deploy: 'Chưa cài', busy: 'Đang cài', low: 'Không đủ tín dụng', error: 'Có lỗi' };
function Card({ title, info, error, children }) {
  return (
    <section className="source" aria-label={title}>
      <header><h3>{title}</h3><span className={`state ${info?.state ?? ''}`} role="status">{info ? STATES[info.state] : error ? 'Không rõ' : 'Đang kiểm tra…'}</span></header>
      {children}
      {(error || info?.message) && <p className="error" role="alert">{error || info.message}</p>}
    </section>
  );
}

function LocalCard({onChange}) {
  const {info,working,error,run}=useSource('local',onChange);
  const [threads,setThreads]=useState(null);
  const n=threads ?? info?.threads;
  return <Card title="VieNeu Local" info={info} error={error}>
    <p>Chạy trên CPU của máy, không dùng tín dụng Modal hay khóa Google.</p>
    {info?.state==='ready' && <>
      <label className="field">ONNX · {info.count} giọng Việt · {n} luồng CPU
        <input type="range" min={1} max={info.maxThreads} value={n} disabled={working} onChange={e=>setThreads(+e.target.value)}/>
      </label>
      <div className="row">
        <button disabled={working || n===info.threads} onClick={()=>run(api.setSource('local',{threads:n}))}>{working?'Đang nạp…':'Áp dụng'}</button>
        <button className="link" disabled={working} onClick={()=>run(api.source('local'),false)}>Cập nhật thống kê</button>
      </div>
      <small>{info.stats ? 'Lần tạo mới nhất: '+info.stats.seconds.toFixed(1)+' giây âm thanh trong '+info.stats.elapsed.toFixed(2)+' giây · '+(info.stats.seconds/info.stats.elapsed).toFixed(1)+'× thời gian thực.' : 'Chưa tạo câu mới trong phiên này. Phát từ cache không tính vào tốc độ.'}</small>
    </>}
    {info && info.state!=='ready' && <button disabled={working} onClick={()=>run(api.setSource('local',{threads:n}))}>Thử nạp lại</button>}
  </Card>;
}

/** A key or token. It is masked by CSS, because the browser would offer to save a real password field. */
function SecretForm({ label, placeholder, button, working, onSave, onCancel }) {
  const id = useId(), [value, setValue] = useState('');
  const submit = async e => { e.preventDefault(); if (await onSave(value)) setValue(''); };
  return (
    <form className="field" onSubmit={submit}><label htmlFor={id}>{label}</label>
      <div className="row"><input id={id} type="text" className="secret" value={value} onChange={e => setValue(e.target.value)} placeholder={placeholder} autoComplete="off" autoCapitalize="off" spellCheck={false} /><button disabled={working || !value.trim()}>{working ? 'Đang thử…' : button}</button>{onCancel && <button type="button" className="ghost" onClick={onCancel}>Thôi</button>}</div>
    </form>
  );
}

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function ModalCard({ onChange }) {
  const { info, working, error, run } = useSource('modal', onChange), [adding, setAdding] = useState(false), id = useId();
  const current = info?.accounts.find(a => a.name === info.account), busy = info?.state === 'busy', form = info && (adding || !current);
  return (
    <Card title="Model trên Modal" info={info} error={error}>
      <p>VieNeu-TTS, 25 giọng Việt cả ba miền. Chạy bằng tài khoản Modal của bạn, tốn khoảng 5 cent cho video 100 câu.</p>
      {current && <div className="field"><label htmlFor={id}>Tài khoản</label>
        <div className="row"><select id={id} value={info.account} disabled={working || busy} onChange={e => run(api.setSource('modal', { account: e.target.value }))}>{info.accounts.map(a => <option key={a.name} value={a.name}>{a.name}{a.added ? '' : ' (đăng nhập trên máy này)'}</option>)}</select>
          {!adding && <button className="ghost" onClick={() => setAdding(true)}>Thêm</button>}{current.added && !adding && <DeleteButton disabled={working || busy} onConfirm={() => run(api.clearSource('modal', { account: current.name }))} />}</div></div>}
      {info?.credit && info.state !== 'low' && <p className="hint">Tín dụng tháng này còn <b>{info.credit.left.toLocaleString('vi-VN', { minimumFractionDigits: 2 })} USD</b> trên {info.credit.of} USD. Khi còn dưới {info.credit.least} USD, web không tạo giọng mới.</p>}
      {form && <><SecretForm label="Token của tài khoản Modal" placeholder="Dán cả Token ID và Token Secret" button="Thêm" working={working} onSave={async token => { const ok = await run(api.setSource('modal', { token })); if (ok) setAdding(false); return ok; }} onCancel={current && (() => setAdding(false))} />
        <p className="hint">Tạo token tại <Out href="https://modal.com/settings/tokens">modal.com/settings/tokens</Out>, rồi dán cả hai chuỗi <code>ak-…</code> và <code>as-…</code>, hoặc dán nguyên dòng lệnh Modal đưa.</p></>}
      {info?.state === 'deploy' && !adding && <div className="row"><button className="primary" disabled={working} onClick={() => run(api.deploySource('modal'))}>Cài lên Modal</button><span className="hint">Chỉ cần một lần cho mỗi tài khoản, khoảng 1–2 phút.</span></div>}
      {busy && <div className="progress"><progress /><span>Đang cài lên tài khoản {info.account}, {clock(info.seconds)}. Bạn có thể đóng cửa sổ này.</span></div>}
      {info?.state === 'ready' && !adding && <p className="hint">Câu đầu tiên sau một lúc nghỉ phải chờ khoảng 10 giây. <button className="link" disabled={working} onClick={() => run(api.deploySource('modal'))}>Cài lại giọng đọc</button></p>}
      {['low', 'error'].includes(info?.state) && !adding && <button className="link" disabled={working} onClick={() => run(api.source('modal'))}>{info.state === 'low' ? 'Kiểm tra lại' : 'Thử lại'}</button>}
    </Card>
  );
}

function GoogleCard({ onChange }) {
  const { info, working, error, run } = useSource('google', onChange), [changing, setChanging] = useState(false), form = info && (changing || !info.key);
  return (
    <Card title="Google Cloud" info={info} error={error}>
      <p>Giọng Chirp 3 HD, Neural2, WaveNet và Standard, tiếng Việt và tiếng Anh. Chirp 3 HD miễn phí 1 triệu ký tự mỗi tháng; video 100 câu dùng khoảng 9.000.</p>
      {info?.key && !changing && <div className="row"><span className="grow">Đang dùng khóa <code>…{info.key}</code>{info.count ? `, có ${info.count} giọng Việt` : ''}</span><button className="ghost" onClick={() => setChanging(true)}>Đổi khóa</button><DeleteButton disabled={working} onConfirm={() => run(api.clearSource('google'))} /></div>}
      {form && <><SecretForm label="Khóa API" placeholder="AIza…" button="Lưu" working={working} onSave={async key => { const ok = await run(api.setSource('google', { key })); if (ok) setChanging(false); return ok; }} onCancel={info.key && (() => setChanging(false))} />
        <details><summary>Cách lấy khóa</summary><ol>
          <li>Tạo một dự án trong <Out href="https://console.cloud.google.com/projectcreate">Google Cloud Console</Out> và <Out href="https://console.cloud.google.com/billing">bật thanh toán</Out>. Google bắt buộc bước này, kể cả khi dùng trong mức miễn phí.</li>
          <li>Bật <Out href="https://console.cloud.google.com/apis/library/texttospeech.googleapis.com">Cloud Text-to-Speech API</Out>.</li>
          <li>Vào <Out href="https://console.cloud.google.com/apis/credentials">Credentials</Out>, chọn <b>Create credentials → API key</b>. Ở phần <b>API restrictions</b> chọn Cloud Text-to-Speech API. Để trống ô <b>Authenticate API calls through a service account</b>.</li>
          <li>Chép khóa rồi dán vào ô trên. Web đọc thử một câu ngắn trước khi lưu.</li></ol></details></>}
      {info?.state === 'error' && !changing && <button className="link" disabled={working} onClick={() => run(api.source('google'))}>Thử lại</button>}
    </Card>
  );
}

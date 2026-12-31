// Forms on the right-hand side: one per kind of scene, plus thumbnail and general settings.
import { useEffect, useId, useRef, useState } from 'react';
import { progressStyles, markers, progressDefaults } from '../shared/progress.js';
import { layouts, galleryInput, gridIcons, gridLimits, slotCount } from '../shared/thumbnail.js';
import { levels, clueSlots, tileLetters, validPositions } from '../shared/templates/guess.js';
import { LETTERS, MAX_OPTIONS, MIN_OPTIONS, pickVoice, THUMB_TEMPLATES } from '../shared/model.js';
import { api, assetUrl, backgroundUrl, uploadImage } from './api.js';
import { Tint } from './Preview.jsx';

// ---------- fields ----------
export function Text({ label, value, onChange, hint, rows, max, placeholder, focus }) {
  const id = useId(), props = { id, value, placeholder, autoFocus: focus, maxLength: max, onChange: e => onChange(e.target.value) };
  return <div className="field"><label htmlFor={id}>{label}</label>{rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}{hint && <small>{hint}</small>}</div>;
}
export function Range({ label, value, onChange, min, max, step = 1, show = v => v }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}<output>{show(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /></div>;
}
export const Toggle = ({ label, value, onChange }) => <label className="toggle"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} /><span>{label}</span></label>;

function Drop({ label, accept, onFile, children, busy, className = '' }) {
  const [over, setOver] = useState(false);
  const take = f => f && onFile(f);
  return (
    <label className={`drop ${className} ${over ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
      <input type="file" accept={accept} onChange={e => { take(e.target.files[0]); e.target.value = ''; }} aria-label={label} />
      {busy ? <span className="busy">Đang xử lý…</span> : children}
    </label>
  );
}

function ImageField({ project, label, value, onChange, notify, kind = 'image', empty = 'Chọn hoặc thả ảnh vào đây' }) {
  const [busy, setBusy] = useState(false);
  const upload = async f => { setBusy(true); try { onChange(await uploadImage(project.id, kind, f)); } catch (e) { notify(e.message, 'error'); } setBusy(false); };
  return (
    <div className="field"><span className="label">{label}</span>
      <Drop label={label} accept="image/*" onFile={upload} busy={busy} className="image">{value ? <img src={assetUrl(project.id, value)} alt="" /> : <span>{empty}</span>}</Drop>
      {value && <div className="under"><button className="link" onClick={() => onChange(null)}>Bỏ ảnh</button>{value.cutout && <small>Ảnh tách nền: hiển thị không khung.</small>}</div>}
    </div>
  );
}

function MediaField({ project, kind, label, accept, value, onChange, notify, fallback, reset = 'Dùng lại mặc định' }) {
  const [busy, setBusy] = useState(false);
  const upload = async f => { setBusy(true); try { const m = await api.upload(project.id, kind, f, { name: f.name }); onChange(m); if (!m.warnings?.length) notify(`Đã thêm ${label.toLowerCase()}.`); } catch (e) { notify(e.message, 'error'); } setBusy(false); };
  return (
    <div className="field"><span className="label">{label}</span>
      <Drop label={label} accept={accept} onFile={upload} busy={busy} className="media"><span><b>{value ? value.name || 'File của bạn' : fallback}</b>{value ? 'Bấm hoặc thả file khác để thay' : 'Bấm hoặc thả file của bạn vào đây'}</span></Drop>
      {value?.warnings?.map(w => <small key={w} className="warn">{w}</small>)}
      {value && <div className="under"><button className="link" onClick={() => onChange(null)}>{reset}</button></div>}
    </div>
  );
}

// ---------- panels ----------
function LetterPicker({question:q,onChange}) {
  const letters=tileLetters(q.text), positions=validPositions(q.text,q.positions);
  return <div className="field">
    <span className="label">Chữ mở sẵn · {positions.length}/{letters.length}</span>
    <small>{letters.length?'Bấm từng chữ để mở hoặc ẩn. Để lại ít nhất một ô cho người xem đoán.':'Nhập đáp án để chọn chữ mở sẵn.'}</small>
    <div className="letterPicker">{letters.map((letter,i)=>{
      const n=i+1, selected=positions.includes(n);
      return <button key={n} aria-label={'Ô '+n+': '+letter} aria-pressed={selected}
        disabled={!selected && positions.length>=letters.length-1}
        onClick={()=>onChange(selected?positions.filter(v=>v!==n):[...positions,n].sort((a,b)=>a-b))}>{letter}</button>;
    })}</div>
    {!!positions.length && <button className="link" onClick={()=>onChange([])}>Ẩn hết chữ gợi ý</button>}
  </div>;
}

function SearchHint({label,value,onChange,video=false,placeholder}){
  const term=value.trim()||placeholder?.trim();
  const kind=video?'video':'ảnh';
  return <div className="searchHint">
    <Text label={label} max={120} value={value} onChange={onChange} placeholder={placeholder||'Gợi ý tìm '+kind}/>
    {term && <a href={'https://www.google.com/search?tbm='+(video?'vid':'isch')+'&q='+encodeURIComponent(term)}
      target="_blank" rel="noopener noreferrer" aria-label={'Tìm '+kind+': '+term}>Tìm {kind} ↗</a>}
  </div>;
}

function FactPanel({project,index,set,notify}){
  const f=project.questions[index].fact;
  const path=['questions',index,'fact'];
  const update=(key,v)=>set([...path,key],v);
  const [busy,setBusy]=useState(false);
  async function uploadSlides(event){
    const files=Array.from(event.target.files).sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
    event.target.value='';
    if(!files.length) return;
    if(files.length<3 || files.length>5) return notify('Chọn từ 3 đến 5 ảnh.','error');
    setBusy(true);
    try{
      const slides=Array(5).fill(null);
      for(const [i,file] of files.entries()) slides[i]=await uploadImage(project.id,'image',file);
      update('slides',slides); update('count',files.length);
    }catch(e){notify(e.message,'error');}
    finally{setBusy(false);}
  }
  return <fieldset className="options">
    <legend>Kiến thức sau đáp án</legend>
    <div className="segments" role="radiogroup" aria-label="Kiến thức sau đáp án">
      {Object.entries({off:'Tắt',video:'Video',slides:'Trình chiếu'}).map(([mode,label])=>
        <button key={mode} role="radio" aria-checked={mode===f.mode} onClick={()=>update('mode',mode)}>{label}</button>)}
    </div>
    {f.mode!=='off' && <>
      <Text label="Thông tin đáng nhớ" max={160} rows={3} value={f.text} onChange={s=>update('text',s)} placeholder="Ví dụ: Cá ngựa đực mang trứng trong túi ấp và sinh con."/>
      <Range label="Thời lượng" min={4} max={7} step={.5} value={f.seconds} onChange={n=>update('seconds',n)} show={n=>n+' giây'}/>
      <Toggle label="Đọc thông tin bằng giọng đã chọn" value={f.read} onChange={v=>update('read',v)}/>
      {f.read && <small>Nếu lời đọc dài hơn, cảnh tự kéo dài để không cắt tiếng.</small>}
      {f.mode==='video'?<>
        <SearchHint label="Từ khóa tìm video" value={f.videoQuery} video onChange={v=>update('videoQuery',v)} placeholder={f.text}/>
        <MediaField project={project} kind="fact" label="Video minh họa" accept="video/*" value={f.video} onChange={v=>update('video',v)} notify={notify} fallback="Chọn video" reset="Bỏ video"/>
        <small>Dùng tối đa 7 giây đầu, tắt âm gốc và tự lặp nếu clip ngắn.</small>
      </>:<>
        <Range label="Số ảnh" min={3} max={5} value={f.count} onChange={n=>update('count',n)}/>
        <label className="filebtn">{busy?'Đang tải…':'Gắn 3–5 ảnh theo tên tệp'}<input type="file" accept="image/*" multiple disabled={busy} onChange={uploadSlides}/></label>
        <div className="pair clueGrid">{f.slides.slice(0,f.count).map((ref,i)=>
          <div key={i} className="field">
            <ImageField project={project} label={'Ảnh kiến thức '+(i+1)} value={ref} notify={notify} onChange={v=>set([...path,'slides',i],v)}/>
            <SearchHint label={'Từ khóa ảnh '+(i+1)} value={f.imageQueries[i]} onChange={v=>set([...path,'imageQueries',i],v)} placeholder={f.text}/>
          </div>)}</div>
      </>}
    </>}
  </fieldset>;
}

export function QuestionPanel({ project, index, set, actions, notify, note }) {
  const q = project.questions[index], at = k => ['questions', index, k], group = useId();
  const options = (list, answer = q.answer) => { set(at('options'), list); set(at('answer'), Math.min(answer, list.length - 1)); };
  return (
    <>
      <header><h2>Câu {index + 1}</h2>
        <div className="tools">
          <button className="ghost" onClick={() => actions.move(index, -1)} disabled={index === 0} aria-label="Chuyển lên">↑</button>
          <button className="ghost" onClick={() => actions.move(index, 1)} disabled={index === project.questions.length - 1} aria-label="Chuyển xuống">↓</button>
          <button className="ghost" onClick={() => actions.copy(index)}>Nhân đôi</button>
          <button className="ghost danger" onClick={() => actions.remove(index)}>Xóa</button>
        </div>
      </header>
      {project.guess ? <>
        <Text label="Đáp án hiện khi hết giờ" max={100} value={q.text} onChange={v=>{
          set(at('text'),v);
          if(project.template==='word') set(at('positions'),validPositions(v,q.positions));
        }} focus={!q.text} placeholder="Ví dụ: Dưa hấu" />
        {project.template==='word' && <LetterPicker question={q} onChange={v=>set(at('positions'),v)}/>}
        <label className="field">Độ khó<select value={q.level} onChange={e=>set(at('level'),+e.target.value)}>
          {levels.map((label,i)=><option key={label} value={i+1}>{i+1} · {label}</option>)}
        </select></label>
        <small>Tiêu đề chung: {project.guess.title} · Đổi trong Cài đặt chung.</small>
      </> : <Text label="Câu hỏi" rows={2} max={200} value={q.text} onChange={v => set(at('text'), v)} placeholder={project.avoid?"Ví dụ: Đi biển hay leo núi?":"Ví dụ: Thủ đô của Nhật Bản là gì?"} focus={!q.text} hint={note} />}
      {project.template==='video'?<>
        <SearchHint video label="Từ khóa tìm video gợi ý" value={q.keywords[0]} onChange={v=>set([...at('keywords'),0],v)} placeholder={q.text}/>
        <MediaField project={project} label="Video gợi ý" kind="clue" accept="video/*" value={q.clip} notify={notify} fallback="Chọn hoặc thả clip" reset="Bỏ clip" onChange={v=>{
          set(at('clip'),v?{file:v.file,name:v.name}:null);
          set(at('image'),v?.poster??null);
        }}/>
        <small>Dùng tối đa 30 giây đầu, tự lặp và tắt âm gốc. Chỉnh thời gian đếm ở Cài đặt chung.</small>
        <ImageField project={project} label="Ảnh khi công bố (tùy chọn)" value={q.answerImage} onChange={v=>set(at('answerImage'),v)} notify={notify} empty="Để trống để tiếp tục phát clip"/>
      </> : project.avoid ? <>
        <Text label="Lựa chọn của người dẫn" max={100} value={q.avoid} onChange={v=>set(at('avoid'),v)} placeholder="Ví dụ: Leo núi" hint="Người xem tự cộng một điểm nếu chọn khác bạn."/>
        <ImageField project={project} label="Ảnh bật mí khi hết giờ" value={q.answerImage} onChange={v=>set(at('answerImage'),v)} notify={notify} empty="Để trống để hiện lựa chọn bằng chữ"/>
      </> : project.board ? <fieldset className="options">
        <legend>Đáp án · {q.scores.reduce((a,b)=>a+b,0)}/100 điểm</legend>
        <small>3–8 đáp án. Video tự xếp theo điểm giảm dần.</small>
        {q.options.map((label,i)=><div className="scoreRow" key={i}>
          {i+1}<input type="text" aria-label={'Đáp án '+(i+1)} value={label} maxLength={80} onChange={e=>set([...at('options'),i],e.target.value)}/>
          <input type="number" min={1} max={100} aria-label={'Điểm '+(i+1)} value={q.scores[i] || ''} onChange={e=>set([...at('scores'),i],Number(e.target.value))}/>
          {q.options.length>3 && <button className="ghost" aria-label={'Bỏ đáp án '+(i+1)} onClick={()=>{set(at('options'),q.options.toSpliced(i,1));set(at('scores'),q.scores.toSpliced(i,1));}}>×</button>}
        </div>)}
        {q.options.length<8 && <button className="link" onClick={()=>{set(at('options'),[...q.options,'']);set(at('scores'),[...q.scores,0]);}}>Thêm đáp án</button>}
      </fieldset> : <>
      {!project.guess && <fieldset className="options"><legend>Đáp án <small>Chọn chữ cái của đáp án đúng</small></legend>
        {q.options.map((o, i) => (
          <div key={i} className={i === q.answer ? 'option right' : 'option'}>
            <label><input type="radio" name={group} checked={i === q.answer} onChange={() => set(at('answer'), i)} aria-label={`Đáp án ${LETTERS[i]} là đúng`} /><b>{LETTERS[i]}</b></label>
            <input type="text" maxLength={80} value={o} aria-label={`Nội dung đáp án ${LETTERS[i]}`} onChange={e => set([...at('options'), i], e.target.value)} />
            {q.options.length > MIN_OPTIONS && <button className="ghost" aria-label={`Bỏ đáp án ${LETTERS[i]}`} onClick={() => options(q.options.filter((_, j) => j !== i), i < q.answer ? q.answer - 1 : i === q.answer ? 0 : q.answer)}>×</button>}
          </div>
        ))}
        {q.options.length < MAX_OPTIONS && <button className="link" onClick={() => options([...q.options, ''])}>Thêm đáp án {LETTERS[q.options.length]}</button>}
      </fieldset>}
      {project.guess ? <>
        <div role="radiogroup" aria-label="Số hình gợi ý" className="segments">
          {[1,2,3,4].map(n=><button key={n} role="radio" aria-checked={q.count===n} onClick={()=>set(at('count'),n)}>{n} {project.template==='emoji'?'emoji':'hình'}</button>)}
        </div>
        <div className="pair clueGrid">
          {clueSlots.slice(0,q.count).map((slot,i)=><div className="field" key={slot}>
            {project.template==='emoji' && <label className="field">Emoji {i+1}<input style={{fontSize:30,textAlign:'center'}} placeholder="🐘" maxLength={32} value={q.keywords[i]} disabled={!!q[slot]} onChange={e=>set([...at('keywords'),i],e.target.value.trim())}/></label>}
            <ImageField project={project} label={(project.template==='emoji'?'Icon thay emoji ':'Hình ')+(i+1)} empty={'Chọn hoặc thả '+(index+1)+'-'+(i+1)+'.png'} value={q[slot]} onChange={v=>set(at(slot),v)} notify={notify}/>
            {project.template!=='emoji' && <SearchHint label={'Từ khóa '+(i+1)} value={q.keywords[i]} onChange={v=>set([...at('keywords'),i],v)}/>}
          </div>)}
        </div>
        <small>{project.template==='emoji'?'Dán một emoji mỗi ô (Mac: Control + Command + Space). Xóa icon riêng để dùng lại emoji.':'Từ khóa chỉ dùng để tìm ảnh, không hiện trong video.'} Gắn hàng loạt: {index+1}-1.png, {index+1}-2.png…</small>
        <ImageField project={project} label="Ảnh khi công bố (tùy chọn)" value={q.answerImage} onChange={v=>set(at('answerImage'),v)} notify={notify} empty="Để trống để giữ các hình gợi ý"/>
      </> : <div className="pair">
        <ImageField project={project} label="Ảnh lúc hỏi" value={q.image} onChange={v => set(at('image'), v)} notify={notify} />
        <ImageField project={project} label="Ảnh lúc hiện đáp án" value={q.answerImage} onChange={v => set(at('answerImage'), v)} notify={notify} empty="Để trống thì giữ ảnh lúc hỏi" />
      </div>}
      </>}
      <FactPanel project={project} index={index} set={set} notify={notify}/>
      <details open={!!(q.ask || q.say)}><summary>Sửa lời đọc</summary>
        <Text label="Đọc câu hỏi" rows={2} max={400} value={q.ask} onChange={v => set(at('ask'), v)} placeholder={project.guess ? "Để trống nếu chỉ đếm giờ" : q.text} hint={project.guess ? "Không đọc tên đáp án trong phần này." : "Dùng khi giọng đọc sai tên riêng hoặc số."} />
        {!project.board && <Text label="Đọc đáp án" rows={2} max={400} value={q.say} onChange={v => set(at('say'), v)} placeholder={project.avoid ? q.avoid : project.guess ? q.text : q.options[q.answer] ? q.options[q.answer] + '.' : ''} hint="Có thể thêm một câu giải thích ngắn." />}
      </details>
    </>
  );
}

export function IntroPanel({ project, set }) {
  const v = project.intro;
  return (<><header><h2>Intro</h2></header>
    <Text label="Dòng chữ trên" max={40} value={v.line1} onChange={s => set(['intro', 'line1'], s)} />
    <Text label="Dòng chữ dưới" max={40} value={v.line2} onChange={s => set(['intro', 'line2'], s)} />
    {v.pills.map((s, i) => <Text key={i} label={`Nhãn luật chơi ${i + 1}`} max={40} value={s} onChange={t => set(['intro', 'pills', i], t)} hint={i === 2 ? 'Để trống nhãn nào thì nhãn đó không hiện. {n} là số câu, {s} là số giây.' : undefined} />)}
    <Text label="Lời chào" rows={2} max={400} value={v.say1} onChange={s => set(['intro', 'say1'], s)} />
    <Text label="Lời đọc luật chơi" rows={3} max={400} value={v.say2} onChange={s => set(['intro', 'say2'], s)} /></>);
}
export function RankPanel({ project, set }) {
  const v = project.rank;
  return (<><header><h2>Màn chấm điểm</h2></header>
    <Text label="Tiêu đề" max={60} value={v.title} onChange={s => set(['rank', 'title'], s)} />
    {['Bậc thấp', 'Bậc giữa', 'Bậc cao'].map((l, i) => <Text key={i} label={l} max={40} value={v.tiers[i]} onChange={s => set(['rank', 'tiers', i], s)} hint={i === 2 ? 'Khoảng điểm tự chia theo số câu hỏi.' : undefined} />)}
    <Text label="Dòng chữ cuối" max={80} value={v.footer} onChange={s => set(['rank', 'footer'], s)} />
    <Text label="Lời đọc" rows={3} max={400} value={v.say} onChange={s => set(['rank', 'say'], s)} /></>);
}
export function OutroPanel({ project, set }) {
  const v = project.outro;
  return (<><header><h2>Outro</h2></header>
    <Text label="Tiêu đề" max={60} value={v.title} onChange={s => set(['outro', 'title'], s)} />
    <Text label="Chữ trên nút" max={24} value={v.button} onChange={s => set(['outro', 'button'], s)} />
    <Text label="Lời đọc" rows={3} max={400} value={v.say} onChange={s => set(['outro', 'say'], s)} />
    <Range label="Thời lượng" min={5} max={20} value={v.seconds} onChange={n => set(['outro', 'seconds'], n)} show={n => `${n} giây`} />
    <p className="hint">Sau khi đăng, vào YouTube Studio gắn video gợi ý và nút đăng ký trùng lên các khung. YouTube cho phép trong 5–20 giây cuối.</p></>);
}

function ThumbnailGrid({project,set,notify,resetSlot}){
  const {grid,odd}=project.thumb;
  const update=(key,value)=>set(['thumb','grid',key],value);
  function resize(key,n){
    const next={...grid,[key]:n};
    update(key,n);
    set(['thumb','odd'],Math.min(odd,next.cols*next.rows));
    resetSlot();
  }
  return <>
    <div className="pair">
      {['cols','rows'].map(key=><label className="field" key={key}>{key==='cols'?'Số cột':'Số hàng'}
        <select value={grid[key]} onChange={e=>resize(key,+e.target.value)}>
          {Array.from({length:gridLimits[key]},(_,i)=><option key={i} value={i+1} disabled={grid.findOdd && i===0 && grid[key==='cols'?'rows':'cols']===1}>{i+1}</option>)}
        </select>
      </label>)}
    </div>
    <Toggle label="Tìm hình khác biệt" value={grid.findOdd} onChange={on=>{
      if(on && grid.cols*grid.rows===1) resize('cols',2);
      update('findOdd',on); resetSlot();
    }}/>
    {grid.findOdd?<Range label="Vị trí hình khác" min={1} max={grid.cols*grid.rows} value={odd} onChange={n=>set(['thumb','odd'],n)} show={n=>'Ô '+n}/>:
      <Toggle label="Cắt ảnh phủ kín ô" value={grid.cover} onChange={on=>update('cover',on)}/>}
    <label className="field">Biểu tượng mỗi ô<select value={grid.icon} onChange={e=>update('icon',e.target.value)}>
      {Object.entries(gridIcons).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    {grid.icon==='text' && <Text label="Ký tự hoặc chữ ngắn" value={grid.symbol} max={8} onChange={v=>update('symbol',v)}/>}
    {grid.icon==='image' && <ImageField project={project} label="Ảnh biểu tượng" value={grid.iconImage} onChange={v=>update('iconImage',v)} notify={notify}/>}
  </>;
}

export function ThumbPanel({ project, set, notify, flush }) {
  const [slot,setSlot]=useState(0);
  const layout=layouts[project.thumb.template];
  const v = project.thumb, [busy, setBusy] = useState(false), [file, setFile] = useState(null);
  const slots=layout?slotCount(v):0;
  const gallery=layout?galleryInput(project,clueSlots):null;
  async function uploadSet(event){
    const files=Array.from(event.target.files).sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
    event.target.value='';
    if(!files.length || busy) return;
    setBusy(true);
    try {
      const selected=files.slice(0,slots);
      for(const [i,file] of selected.entries()){
        const ref=await uploadImage(project.id,'image',file);
        set(['thumb','slots',i],ref);
      }
      notify('Đã gắn '+selected.length+' ảnh theo tên tệp.'+(files.length>selected.length?' Đã bỏ qua ảnh vượt số ô.':''));
      setSlot(0);
    }catch(e){notify(e.message,'error');}
    finally{setBusy(false);}
  }
  const save = async () => { setBusy(true); try { await flush(); setFile(await api.thumbnail(project.id)); } catch (e) { notify(e.message, 'error'); } setBusy(false); };
  return (<><header><h2>Thumbnail</h2></header>
    <div className="segments thumbStyles" role="radiogroup" aria-label="Kiểu thumbnail">{THUMB_TEMPLATES.map((l, i) => !l || ((project.guess || project.avoid) && i<2) ? null : <button key={l} role="radio" aria-checked={v.template === i} onClick={() => {setSlot(0);set(['thumb', 'template'], i);}}>{l}</button>)}</div>
    <Text label={layout?"Tiêu đề · chữ trắng":"Dòng chữ trên"} max={40} value={v.line1} onChange={s => set(['thumb', 'line1'], s)} />
    <Text label={layout?"Tiêu đề · chữ vàng":"Dòng chữ dưới"} max={40} value={v.line2} onChange={s => set(['thumb', 'line2'], s)} />
    {v.template === 2 && <Text label="Nhãn nhỏ" max={40} value={v.badge} onChange={s => set(['thumb', 'badge'], s)} />}
    {((layout || v.template === 1 || project.guess || project.avoid) && project.questions.length>0) && <div className="field"><label htmlFor="tq">{layout?"Lấy ảnh lần lượt từ câu":project.guess || project.avoid ? "Lấy ảnh từ" : "Lấy đáp án từ"}</label><select id="tq" value={v.question} onChange={e => set(['thumb', 'question'], +e.target.value)}>{project.questions.map((q, i) => <option key={q.id} value={i}>{i + 1}. {q.text || 'Chưa có câu hỏi'}</option>)}</select></div>}
    {!(v.template===5 && v.grid.findOdd) && <Range label="Màu nền" min={0} max={359} value={v.hue} onChange={n => set(['thumb', 'hue'], n)} show={() => ''} />}
    {layout ? <>
      {v.template===5 && <ThumbnailGrid project={project} set={set} notify={notify} resetSlot={()=>setSlot(0)}/>}
      {v.template===7 && <>
        <div className="pair">{['Nhãn trái','Nhãn phải'].map((label,i)=><Text key={label} label={label} value={v.labels[i]} max={40} onChange={s=>set(['thumb','labels',i],s)} placeholder={gallery.labels[i]}/>)}</div>
        <Text label="Chữ ở giữa" max={10} value={v.join} onChange={s=>set(['thumb','join'],s)}/>
      </>}
      <div className="field"><span className="label">Ảnh thumbnail</span>
        <small>{v.template===5 && v.grid.findOdd?'Ô 1 là hình lặp, ô 2 là hình khác biệt.':'Ảnh câu hỏi tự lặp khi chưa đủ. Chọn ô bên dưới để thay riêng ảnh thumbnail.'}</small>
        <div className="thumbSlots">{Object.entries(gallery.images).filter(([key])=>key!=='icon').map(([key,ref])=>
          <button key={key} aria-pressed={slot===+key} aria-label={'Chọn ảnh '+(+key+1)} onClick={()=>setSlot(+key)}>
            {ref && <img src={assetUrl(project.id,ref)} alt=""/>}<span>{+key+1}</span>
          </button>)}</div>
      </div>
      <div className="row">
        <label className="filebtn">Gắn nhiều ảnh<input type="file" accept="image/*" multiple disabled={busy} onChange={uploadSet}/></label>
        {v.slots.slice(0,slots).some(Boolean) && <button className="link" disabled={busy} onClick={()=>set(['thumb','slots'],v.slots.map((a,i)=>i<slots?null:a))}>Dùng ảnh tự động</button>}
      </div>
      <small>Gắn từ ô 1 theo tên tệp, tối đa {slots} ảnh.</small>
      <ImageField key={slot} project={project} label={'Thay ảnh '+(slot+1)} value={v.slots[slot]} onChange={a=>set(['thumb','slots',slot],a)} notify={notify} empty="Chọn hoặc thả ảnh riêng vào đây"/>
    </> : <ImageField project={project} label="Hình chính" value={v.image} onChange={a => set(['thumb', 'image'], a)} notify={notify} empty={project.guess || project.avoid?"Để trống để dùng ảnh câu đã chọn":"Để trống thì dùng nhân vật bóng đèn"} />}
    <button onClick={save} disabled={busy}>{busy ? 'Đang xử lý…' : 'Xuất ảnh 4K'}</button>
    {file && <p className="hint">Đã xuất. <a href={file.url + '?download'}>Tải {file.name}</a></p>}</>);
}

function ProgressPanel({project,set,notify}) {
  const bar=project.progress ?? progressDefaults(project.template);
  const update=(key,value)=>set(['progress'],{...bar,[key]:value});
  return <>
    <h3>Thanh đếm ngược</h3>
    <div className="segments barStyles" aria-label="Kiểu thanh đếm ngược" role="radiogroup">
      {Object.entries(progressStyles).map(([key,label])=><button key={key} role="radio" aria-checked={bar.style===key} onClick={()=>update('style',key)}>{label}</button>)}
    </div>
    <div className="pair">
      <label className="field">Màu thanh<input type="color" value={bar.color} onChange={e=>update('color',e.target.value)}/></label>
      <label className="field">Sắp hết giờ<input type="color" value={bar.warning} onChange={e=>update('warning',e.target.value)}/></label>
    </div>
    <Toggle label="Hiện số giây còn lại" value={bar.seconds} onChange={v=>update('seconds',v)}/>
    <label className="field">Hình chạy theo thanh
      <select value={bar.marker} onChange={e=>update('marker',e.target.value)}>
        {Object.entries(markers).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {bar.marker==='image' && <ImageField project={project} label="Ảnh chạy theo thanh" value={bar.image} notify={notify} onChange={v=>set(['progress','image'],v)} empty="Thả ảnh vào đây · nên dùng PNG trong suốt"/>}
    {bar.marker!=='none' && <Range label="Kích thước hình" min={28} max={70} value={bar.size} show={v=>v+' px'} onChange={v=>update('size',v)}/>}
  </>;
}

const SAMPLES = { vi: 'Thủ đô của Việt Nam là thành phố nào? Huế, Hà Nội, hay Đà Nẵng?', other: 'What is the capital of France? Paris, London, or Rome?' };
const player = new Audio(); // only one, so a new sample cuts off the previous one

export function SettingsPanel({ project, set, meta, notify, openVoices, want }) {
  const { voice, timing, media, channel, palette } = project, [pick, setPick] = useState(0), [trying, setTrying] = useState(false), hue = Math.min(pick, palette.length - 1);
  const current = pickVoice(voice, meta.voices), source = meta.sources.find(s => s.id === current?.source) ?? meta.sources[0], choices = meta.voices.filter(v => v.source === source.id), used = useRef({});
  const choose = v => { set(['voice', 'id'], v.id); set(['voice', 'lang'], v.lang); };
  const switchTo = s => { // back to the voice last used there; a source that is not ready is set up first
    if (!s.ready) return openVoices(s.id);
    if (current) used.current[current.source] = current.id;
    const list = meta.voices.filter(v => v.source === s.id), next = list.find(v => v.id === used.current[s.id]) ?? pickVoice({ id: '', lang: voice.lang }, list); if (next) choose(next);
  };
  useEffect(() => { const s = meta.sources.find(x => x.id === want); if (s?.ready && s.id !== current?.source) switchTo(s); }, [meta]); // set up a moment ago
  const listen = async () => {
    setTrying(true);
    try { const { lines } = await api.tts({ ...voice, id: current.id }, { a: SAMPLES[current.lang.slice(0, 2)] ?? SAMPLES.other }); player.src = lines.a.url; await player.play(); } catch (e) { notify(e.message, 'error', e.setup && { label: 'Cấu hình', run: () => openVoices() }); }
    setTrying(false);
  };
  return (<><header><h2>Cài đặt chung</h2></header>
    <h3>Kênh</h3>
    <Text label="Tên kênh" max={40} value={channel.name} onChange={s => set(['channel', 'name'], s)} hint="Hiện ở góc intro. Để trống thì ẩn." />
    <ImageField project={project} kind="logo" label="Logo" value={channel.logo} onChange={a => set(['channel', 'logo'], a)} notify={notify} />
    <h3>Giọng đọc</h3>
    <div className="field"><span className="label">Nguồn giọng <button className="link" onClick={() => openVoices()}>Cấu hình</button></span>
      <div className="segments" role="radiogroup" aria-label="Nguồn giọng">{meta.sources.map(s => <button key={s.id} role="radio" aria-checked={s === source} onClick={() => s !== source && switchTo(s)}>{s.name}</button>)}</div></div>
    {source.ready ? <><div className="field"><label htmlFor="voice">Giọng</label>
      <select id="voice" value={current.id} onChange={e => choose(meta.voices.find(v => v.id === e.target.value))}>{current.missing && <option value={current.id}>{current.label} · không còn nữa</option>}{[...Map.groupBy(choices, v => v.group)].map(([name, list]) => <optgroup key={name} label={name}>{list.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>)}</select></div>
      {source.id==='local' && <small>ONNX trên máy · Không cần Internet. Bấm Cấu hình để chỉnh luồng CPU và xem tốc độ.</small>}
      <button className="ghost" onClick={listen} disabled={trying || current.missing}>{trying ? 'Đang tạo giọng…' : 'Nghe thử'}</button></>
      : <div className="notice">{source.error} <button className="link" onClick={() => openVoices(source.id)}>Cấu hình ngay</button></div>}
    <Range label="Tốc độ đọc" min={0.6} max={1.6} step={0.05} value={voice.rate} onChange={n => set(['voice', 'rate'], n)} show={n => `${n.toFixed(2)}×`} />
    {project.board && <>
      <h3>Popular Answers</h3>
      <Text label="Tiêu đề bảng" value={project.board.title} max={70} onChange={v=>set(['board','title'],v)}/>
      <Range label="Số ô tối thiểu" min={3} max={8} value={project.board.slots} onChange={v=>set(['board','slots'],v)}/>
      <Range label="Thời gian lật (giây)" min={.2} max={.8} step={.1} value={project.board.flip} onChange={v=>set(['board','flip'],v)}/>
      <Range label="Khoảng cách tối thiểu (giây)" min={.5} max={5} step={.1} value={project.board.gap} onChange={v=>set(['board','gap'],v)}/>
      {[['reverse','Mở từ điểm thấp lên cao'],['sound','Âm thanh lật ô'],['simulated','Hiện nhãn điểm mô phỏng'],['readScores','Đọc kèm điểm khi đọc đáp án']].map(([key,label])=>
        <Toggle key={key} label={label} value={project.board[key]} onChange={v=>set(['board',key],v)}/>)}
    </>}
    {project.avoid ? <>
      <h3>Đừng nói trùng tôi</h3>
      <Text label="Tiêu đề chung" value={project.avoid.title} max={100} onChange={v=>set(['avoid','title'],v)}/>
      <Text label="Nhãn khi không có ảnh" value={project.avoid.caption} max={100} onChange={v=>set(['avoid','caption'],v)}/>
      <label className="field">Ảnh bật mí<select value={project.avoid.fit} onChange={e=>set(['avoid','fit'],e.target.value)}>
        <option value="cover">Phủ kín khung</option><option value="contain">Giữ trọn ảnh</option>
      </select></label>
    </> : project.guess ? <>
      <h3>{project.template==='emoji'?'Nhìn emoji đoán đáp án':project.template==='video'?'Nhìn video đoán đáp án':project.template==='word'?'Đoán ô chữ':'Đoán qua hình ảnh'}</h3>
      <Text label="Tiêu đề chung" value={project.guess.title} max={100} onChange={v=>set(['guess','title'],v)} placeholder="Đoán tên con vật"/>
      {project.template!=='video' && <>
      <label className="field">Ký hiệu giữa các hình<select value={project.guess.separator} onChange={e=>set(['guess','separator'],e.target.value)}>
        {['','→','&'].map(v=><option key={v} value={v}>{v||'Không dùng'}</option>)}
      </select></label>
      <Toggle label="Hiện lần lượt từng hình" value={project.guess.stagger} onChange={v=>set(['guess','stagger'],v)}/>
      {project.template!=='word' && project.guess.tiles!=='off' && <label className="field">Ô chữ (dự án cũ)<select value={project.guess.tiles} onChange={e=>set(['guess','tiles'],e.target.value)}>
        <option value="auto">Chỉ câu có từ 2 hình</option><option value="on">Mọi câu</option><option value="off">Ẩn ô chữ</option>
      </select></label>}
      {project.guess.tiles!=='off' && <>
        <Toggle label="Giữ khoảng trắng giữa các từ" value={project.guess.spaces} onChange={v=>set(['guess','spaces'],v)}/>
        <Toggle label="Lật lần lượt từng chữ" value={project.guess.flip} onChange={v=>set(['guess','flip'],v)}/>
        {project.template==='word'?<small>Chọn chữ mở sẵn trong từng câu hoặc tạo bằng prompt ChatGPT.</small>:<label className="field">Chữ cái cho trước<select value={project.guess.hint} onChange={e=>set(['guess','hint'],e.target.value)}>
          <option value="none">Không gợi ý</option><option value="first">Chữ đầu</option><option value="random">Một chữ ngẫu nhiên</option>
        </select></label>}
      </>}
      </>}
      <Toggle label="Hiện thang độ khó" value={project.guess.showLevels} onChange={v=>set(['guess','showLevels'],v)}/>
      <Toggle label="Tên độ khó bằng tiếng Anh" value={project.guess.english} onChange={v=>set(['guess','english'],v)}/>
    </> : <Toggle label="Đọc cả các đáp án" value={timing.readOptions} onChange={b => set(['timing', 'readOptions'], b)} />}
    <h3>Nhịp</h3>
    <Range label="Thời gian suy nghĩ" min={3} max={30} value={timing.think} onChange={n => set(['timing', 'think'], n)} show={n => `${n} giây`} />
    <Range label="Giữ đáp án trên màn hình" min={1.5} max={10} step={0.5} value={timing.hold} onChange={n => set(['timing', 'hold'], n)} show={n => `${n} giây`} />
    <ProgressPanel project={project} set={set} notify={notify}/>
    <h3>Hình và nhạc</h3>
    <MediaField project={project} kind="background" label="Video nền" accept="video/*,image/*" value={media.background} onChange={m => set(['media', 'background'], m)} notify={notify} fallback="Tia xoáy (mặc định)" />
    <div className="field"><span className="label">Màu nền lần lượt theo câu</span>
      <div className="swatches">{palette.map((h, i) => <button key={i} className={i === hue ? 'swatch on' : 'swatch'} aria-label={`Màu ${i + 1}`} aria-pressed={i === hue} onClick={() => setPick(i)}><Tint hue={h}>{style => <img src={backgroundUrl(project, 'still.jpg')} alt="" style={style} />}</Tint></button>)}
        {palette.length < 12 && <button className="swatch add" aria-label="Thêm màu" onClick={() => { set(['palette'], [...palette, (palette.at(-1) + 60) % 360]); setPick(palette.length); }}>+</button>}</div>
      <input type="range" min={0} max={359} value={palette[hue]} aria-label="Chỉnh màu đang chọn" onChange={e => set(['palette', hue], +e.target.value)} />
      {palette.length > 1 && <div className="under"><button className="link" onClick={() => { set(['palette'], palette.filter((_, i) => i !== hue)); setPick(Math.max(0, hue - 1)); }}>Bỏ màu này</button></div>}</div>
    <MediaField project={project} kind="transition" label="Chuyển cảnh (phông xanh)" accept="video/*" value={media.transition} onChange={m => set(['media', 'transition'], m)} notify={notify} fallback="Sóng cam (mặc định)" />
    <MediaField project={project} kind="music" label="Nhạc nền" accept="audio/*" value={media.music} onChange={m => set(['media', 'music'], m)} notify={notify} fallback="Chưa có nhạc" reset="Bỏ nhạc" />
    {media.music && <Range label="Âm lượng nhạc" min={0} max={1} step={0.05} value={media.musicVolume} onChange={n => set(['media', 'musicVolume'], n)} show={n => `${Math.round(n * 100)}%`} />}
    <h3>Các phần trong video</h3>
    <Toggle label="Intro" value={project.intro.on} onChange={b => set(['intro', 'on'], b)} /><Toggle label="Màn chấm điểm" value={project.rank.on} onChange={b => set(['rank', 'on'], b)} /><Toggle label="Outro" value={project.outro.on} onChange={b => set(['outro', 'on'], b)} /></>);
}

import { useState, useRef } from 'react';
import { makePrompt, templates } from '../shared/templates/registry.js';

export function Prompt({type,onCopy}) {
  const pictures=type==='emoji'||type==='guess'||type==='word';
  const [slideCount,setSlideCount]=useState(3);
  const [facts,setFacts]=useState(false);
  const [hints,setHints]=useState('auto');
  const [topic,setTopic]=useState(type==='avoid'?'Đồ ăn và sở thích':type==='video'?'Động vật':pictures?'Trái cây':type==='popular'?'Cuộc sống hàng ngày':'Kiến thức tổng hợp');
  const [count,setCount]=useState(30), [amount,setAmount]=useState(pictures?0:5);
  const [language,setLanguage]=useState('Tiếng Việt'), [audience,setAudience]=useState('Mọi lứa tuổi');
  const [status,setStatus]=useState(''), area=useRef(null);
  const prompt=makePrompt(type,topic,count,language,audience,amount,hints,facts,slideCount);
  async function copy(){
    onCopy({count:Number(count),amount,hints,facts,slideCount});
    try { await navigator.clipboard.writeText(prompt); setStatus('Đã chép. Dán vào ChatGPT, rồi chép kết quả vào ô dữ liệu bên dưới.'); }
    catch { area.current.select(); setStatus('Nhấn ⌘C hoặc Ctrl+C để chép.'); }
  }
  return <details onChange={()=>setStatus('')}>
    <summary>Tạo prompt ChatGPT · {templates[type].label}</summary>
    <div className="promptFields">
      <label>Chủ đề<input value={topic} onChange={e=>setTopic(e.target.value)} /></label>
      <label>Đối tượng<input value={audience} onChange={e=>setAudience(e.target.value)} /></label>
      <label>Ngôn ngữ<select value={language} onChange={e=>setLanguage(e.target.value)}><option>Tiếng Việt</option><option>Tiếng Anh</option></select></label>
      <label>Số câu<input type="number" min="1" max="500" value={count} onChange={e=>setCount(e.target.value)} /></label>
      {pictures && <label>Số {type==='emoji'?'emoji':'hình'} mỗi câu<select value={amount} onChange={e=>setAmount(+e.target.value)}><option value={0}>Trộn 1–4 {type==='emoji'?'emoji':'hình'} (2 → 3 → 4 → 1)</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n} {type==='emoji'?'emoji':'hình'}</option>)}</select></label>}
      {type==='word' && <label>Chữ cái mở sẵn<select value={hints} onChange={e=>setHints(e.target.value)}>
        <option value="auto">Giảm dần: 3 → 2 → 1 → 0</option>
        <option value="0">Ẩn hết</option>
        {[1,2,3,4].map(n=><option key={n} value={n}>{n} chữ mỗi câu</option>)}
      </select></label>}
      {type==='popular' && <label>Đáp án mỗi câu<select value={amount} onChange={e=>setAmount(+e.target.value)}>{[3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>}
    </div>
    <label className="toggle"><input type="checkbox" checked={facts} onChange={e=>setFacts(e.target.checked)}/>Thêm kiến thức sau đáp án</label>
    {facts && <div className="promptFields">
      <label>Số ảnh kiến thức mỗi câu<select value={slideCount} onChange={e=>setSlideCount(+e.target.value)}>
        {[3,4,5].map(n=><option value={n} key={n}>{n} ảnh</option>)}
      </select></label>
      <small>ChatGPT sẽ gợi ý 1 từ khóa video và {slideCount} từ khóa ảnh bằng tiếng Anh cho mỗi câu. Bạn tự chọn tư liệu để gắn.</small>
    </div>}
    <textarea ref={area} aria-label="Prompt ChatGPT" readOnly rows={4} value={prompt}/>
    <div className="promptActions">
      <button type="button" disabled={!topic.trim() || !audience.trim() || !Number.isInteger(+count) || count<1 || count>500} onClick={copy}>Copy prompt</button>
      <small role="status">{status}</small>
    </div>
  </details>;
}

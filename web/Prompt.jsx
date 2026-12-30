import { useState, useRef } from 'react';
import { makePrompt, templates } from '../shared/templates/registry.js';

export function Prompt({type}) {
  const [topic,setTopic]=useState(type==='guess'?'Trái cây':type==='popular'?'Cuộc sống hàng ngày':'Kiến thức tổng hợp');
  const [count,setCount]=useState(30), [amount,setAmount]=useState(5);
  const [language,setLanguage]=useState('Tiếng Việt'), [audience,setAudience]=useState('Mọi lứa tuổi');
  const [status,setStatus]=useState(''), area=useRef(null);
  const prompt=makePrompt(type,topic,count,language,audience,amount);
  async function copy(){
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
      {type==='popular' && <label>Đáp án mỗi câu<select value={amount} onChange={e=>setAmount(+e.target.value)}>{[3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>}
    </div>
    <textarea ref={area} aria-label="Prompt ChatGPT" readOnly rows={4} value={prompt}/>
    <button disabled={!topic.trim() || !audience.trim() || !Number.isInteger(+count) || count<1 || count>500} onClick={copy}>Copy prompt</button>
    <small role="status">{status}</small>
  </details>;
}

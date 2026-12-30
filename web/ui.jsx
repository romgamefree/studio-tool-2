// Small building blocks shared by several pages.
import { useEffect, useRef, useState } from 'react';

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null), pressed = useRef(null); // a click outside closes, but not a text selection that ends outside
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); onClose(); }} onMouseDown={e => { pressed.current = e.target; }} onClick={e => e.target === ref.current && pressed.current === ref.current && onClose()} aria-label={title}><div className="box"><header><h2>{title}</h2><button className="ghost" aria-label="Đóng" onClick={onClose}>×</button></header>{children}</div></dialog>;
}

/** Deletes only after a second click. */
export function DeleteButton({ onConfirm, label = 'Xóa', disabled }) {
  const [sure, setSure] = useState(false);
  return sure ? <span className="confirm"><button type="button" className="danger" onClick={() => { setSure(false); onConfirm(); }}>Xóa thật</button><button type="button" className="ghost" onClick={() => setSure(false)}>Giữ lại</button></span> : <button type="button" className="ghost danger" disabled={disabled} onClick={() => setSure(true)}>{label}</button>;
}

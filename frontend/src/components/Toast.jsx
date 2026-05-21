import { useState, useEffect, useCallback, useRef } from "react";

const STYLES = `
@keyframes toastIn  { from { opacity:0; transform:translateX(120%) } to { opacity:1; transform:translateX(0) } }
@keyframes toastOut { from { opacity:1; transform:translateX(0) }     to { opacity:0; transform:translateX(120%) } }
`;

const ICONS = { error:"❌", success:"✅", warning:"⚠️", info:"💡" };
const COLORS = {
  error:   { bg:"rgba(239,68,68,0.12)",   border:"rgba(239,68,68,0.3)",   text:"#ef4444" },
  success: { bg:"rgba(16,185,129,0.12)",  border:"rgba(16,185,129,0.3)",  text:"#10b981" },
  warning: { bg:"rgba(245,158,11,0.12)",  border:"rgba(245,158,11,0.3)",  text:"#f59e0b" },
  info:    { bg:"rgba(124,58,237,0.12)",  border:"rgba(124,58,237,0.3)",  text:"#7c3aed" },
};

let _addToast = null;

export const toast = {
  error:   (msg) => _addToast?.({ type:"error",   msg }),
  success: (msg) => _addToast?.({ type:"success", msg }),
  warning: (msg) => _addToast?.({ type:"warning", msg }),
  info:    (msg) => _addToast?.({ type:"info",     msg }),
};

const ToastItem = ({ id, type, msg, onRemove }) => {
  const [leaving, setLeaving] = useState(false);
  const c = COLORS[type] || COLORS.info;

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => onRemove(id), 280);
  }, [id, onRemove]);

  useEffect(() => {
    const t = setTimeout(dismiss, 4000);
    return () => clearTimeout(t);
  }, [dismiss]);

  return (
    <div onClick={dismiss} style={{
      display:"flex", alignItems:"flex-start", gap:"10px",
      padding:"12px 16px", borderRadius:"14px", cursor:"pointer",
      background: c.bg, border:`1px solid ${c.border}`,
      backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)",
      boxShadow:"0 8px 32px rgba(0,0,0,0.2)",
      minWidth:"260px", maxWidth:"340px",
      animation: `${leaving ? "toastOut" : "toastIn"} 0.28s ease both`,
    }}>
      <span style={{ fontSize:"16px", flexShrink:0, marginTop:"1px" }}>{ICONS[type]}</span>
      <p style={{
        color:"var(--text-color)", fontSize:"13px", fontWeight:"600",
        margin:0, lineHeight:1.4, flex:1,
      }}>{msg}</p>
    </div>
  );
};

export const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const addToast = useCallback(({ type, msg }) => {
    const id = ++counter.current;
    setToasts(prev => [...prev.slice(-4), { id, type, msg }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  useEffect(() => { _addToast = addToast; return () => { _addToast = null; }; }, [addToast]);

  if (toasts.length === 0) return null;

  return (
    <>
      <style>{STYLES}</style>
      <div style={{
        position:"fixed", bottom:"24px", right:"24px",
        zIndex:9999, display:"flex", flexDirection:"column",
        gap:"8px", alignItems:"flex-end",
      }}>
        {toasts.map(t => (
          <ToastItem key={t.id} {...t} onRemove={removeToast} />
        ))}
      </div>
    </>
  );
};

import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { getWishes, createWish, upvoteWish, deleteWish } from "../services/api";

const STYLES = `
@keyframes slideInRight {
  from { opacity: 0; transform: translateX(20px); }
  to   { opacity: 1; transform: translateX(0); }
}
@keyframes spinW {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
`;

const WishesPanel = ({ onClose }) => {
  const { user: me } = useAuth();
  const myId = me?.id;

  const [wishes, setWishes]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText]       = useState("");
  const [sending, setSending] = useState(false);
  const [upvoted, setUpvoted] = useState(() => {
    try { return JSON.parse(localStorage.getItem("upvotedWishes") || "[]"); } catch { return []; }
  });

  useEffect(() => {
    getWishes()
      .then(setWishes)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async () => {
    if (!text.trim() || text.length > 200) return;
    setSending(true);
    try {
      const w = await createWish(text.trim());
      setWishes(prev => [w, ...prev]);
      setText("");
    } catch {}
    setSending(false);
  };

  const handleUpvote = async (id) => {
    if (upvoted.includes(id)) return;
    try {
      const res = await upvoteWish(id);
      setWishes(prev => prev.map(w => w.id === id ? { ...w, upvotes: res.upvotes } : w));
      const next = [...upvoted, id];
      setUpvoted(next);
      localStorage.setItem("upvotedWishes", JSON.stringify(next));
    } catch {}
  };

  const handleDelete = async (id) => {
    try {
      await deleteWish(id);
      setWishes(prev => prev.filter(w => w.id !== id));
    } catch {}
  };

  const timeAgo = (d) => {
    const m = Math.floor((Date.now() - new Date(d)) / 60000);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <>
      <style>{STYLES}</style>

      {/* Backdrop */}
      <div onClick={onClose} style={{
        position:"fixed", inset:0, zIndex:1099,
        background:"rgba(0,0,0,0.25)", backdropFilter:"blur(2px)",
      }} />

      {/* Panel */}
      <div style={{
        position:"fixed", top:"72px", right:"16px", zIndex:1200,
        width:"340px", maxWidth:"calc(100vw - 32px)",
        maxHeight:"calc(100vh - 100px)",
        background:"var(--block-bg)", backdropFilter:"blur(24px)",
        borderRadius:"20px", border:"1px solid var(--block-border)",
        boxShadow:"0 20px 60px rgba(0,0,0,0.35)",
        animation:"slideInRight 0.2s ease",
        display:"flex", flexDirection:"column", overflow:"hidden",
      }}>
        {/* Header */}
        <div style={{
          padding:"16px 18px 12px",
          borderBottom:"1px solid var(--block-border)",
          position:"relative",
        }}>
          <div style={{ position:"absolute", top:0, left:"18px", right:"18px", height:"2px",
            background:"linear-gradient(90deg,#7c3aed,#ec4899,transparent)",
            borderRadius:"0 0 4px 4px" }} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div>
              <p style={{ color:"var(--text-color)", fontWeight:"800", fontSize:"14px", margin:"0 0 2px" }}>
                💡 User Wishes
              </p>
              <p style={{ color:"var(--text-color)", opacity:0.4, fontSize:"11px", margin:0 }}>
                What would you like to see added?
              </p>
            </div>
            <button onClick={onClose} style={{
              background:"none", border:"none", cursor:"pointer",
              color:"var(--text-color)", opacity:0.3, fontSize:"18px", lineHeight:1,
            }}>✕</button>
          </div>

          {/* Input */}
          <div style={{ display:"flex", gap:"8px", marginTop:"12px" }}>
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSubmit()}
              placeholder="Your idea... (max 200 chars)"
              maxLength={200}
              style={{
                flex:1, background:"rgba(255,255,255,0.05)",
                border:"1px solid var(--block-border)", borderRadius:"10px",
                padding:"8px 12px", color:"var(--text-color)", fontSize:"12px",
                outline:"none",
              }}
            />
            <button onClick={handleSubmit} disabled={sending || !text.trim()} style={{
              padding:"8px 14px", borderRadius:"10px", border:"none",
              background: text.trim() ? "linear-gradient(135deg,#7c3aed,#5b21b6)" : "rgba(124,58,237,0.15)",
              color: text.trim() ? "white" : "#7c3aed",
              fontWeight:"700", fontSize:"12px", cursor: text.trim() ? "pointer" : "default",
              flexShrink:0, transition:"all 0.2s",
            }}>
              {sending ? "..." : "Send"}
            </button>
          </div>
        </div>

        {/* Wishes list */}
        <div style={{ overflowY:"auto", flex:1, padding:"8px 0" }}>
          {loading ? (
            <div style={{ display:"flex", justifyContent:"center", padding:"24px" }}>
              <div style={{ width:"20px", height:"20px", borderRadius:"50%",
                border:"2px solid var(--block-border)", borderTopColor:"#7c3aed",
                animation:"spinW 0.8s linear infinite" }} />
            </div>
          ) : wishes.length === 0 ? (
            <p style={{ color:"var(--text-color)", opacity:0.3, fontSize:"13px",
              textAlign:"center", padding:"24px 16px", margin:0 }}>
              No wishes yet — be the first! 🌟
            </p>
          ) : wishes.map((w, i) => {
            const isOwn    = w.user_id === myId;
            const hasVoted = upvoted.includes(w.id);
            return (
              <div key={w.id} style={{
                display:"flex", gap:"10px", padding:"10px 18px",
                borderBottom: i < wishes.length - 1 ? "1px solid var(--block-border)" : "none",
                alignItems:"flex-start",
              }}>
                <button onClick={() => !isOwn && handleUpvote(w.id)} style={{
                  display:"flex", flexDirection:"column", alignItems:"center",
                  gap:"2px", background:"none", border:"none",
                  cursor: isOwn ? "default" : "pointer",
                  flexShrink:0, minWidth:"32px",
                  opacity: isOwn ? 0.3 : 1,
                }}>
                  <div style={{
                    width:"28px", height:"28px", borderRadius:"8px",
                    background: hasVoted ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.05)",
                    border: `1px solid ${hasVoted ? "#7c3aed" : "var(--block-border)"}`,
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:"12px", transition:"all 0.2s",
                    color: hasVoted ? "#7c3aed" : "var(--text-color)",
                  }}>▲</div>
                  <span style={{ color: hasVoted ? "#7c3aed" : "var(--text-color)",
                    opacity: hasVoted ? 1 : 0.5, fontSize:"11px", fontWeight:"700" }}>
                    {w.upvotes}
                  </span>
                </button>

                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{ color:"var(--text-color)", fontSize:"13px",
                    margin:"0 0 4px", lineHeight:1.4, wordBreak:"break-word" }}>
                    {w.content}
                  </p>
                  <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                    <span style={{ color:"var(--text-color)", opacity:0.4, fontSize:"11px",
                      fontWeight:"600" }}>@{w.username}</span>
                    <span style={{ color:"var(--text-color)", opacity:0.25, fontSize:"10px" }}>
                      {timeAgo(w.created_at)}
                    </span>
                  </div>
                </div>

                {isOwn && (
                  <button onClick={() => handleDelete(w.id)} style={{
                    background:"none", border:"none", cursor:"pointer",
                    color:"var(--text-color)", opacity:0.2, fontSize:"13px",
                    padding:"0 2px", flexShrink:0, transition:"opacity 0.2s",
                  }}
                    onMouseEnter={e => e.currentTarget.style.opacity="0.6"}
                    onMouseLeave={e => e.currentTarget.style.opacity="0.2"}
                  >✕</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};

export default WishesPanel;

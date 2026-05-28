import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const STYLES = `
@keyframes orbPulse {
  0%, 100% { opacity: 0.7; transform: scale(1); }
  50%       { opacity: 1;   transform: scale(1.06); }
}
@keyframes orbPing {
  75%, 100% { transform: scale(2.2); opacity: 0; }
}
@keyframes orbIn {
  from { opacity: 0; transform: scale(0.88); }
  to   { opacity: 1; transform: scale(1); }
}
@keyframes cardIn {
  from { opacity: 0; transform: translateX(-50%) translateY(6px); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0); }
}
`;

const NODES = [
  { id: 1, title: "Chat",       icon: "💬", color: "#7c3aed", to: "/chat",        desc: "Message your friends directly"   },
  { id: 2, title: "Profile",    icon: "👤", color: "#10b981", to: null,            desc: "View & edit your public profile"  },
  { id: 3, title: "AI Advisor", icon: "🤖", color: "#f59e0b", to: "/suggestions",  desc: "Get personalized recommendations" },
  { id: 4, title: "Stats",      icon: "📊", color: "#ef4444", to: "/",             desc: "Live stats on your Home page"     },
  { id: 5, title: "Music",      icon: "🎵", color: "#ec4899", to: "/music",        desc: "Your personal Top 100"            },
  { id: 6, title: "Catalog",    icon: "🔍", color: "#38bdf8", to: "/catalog",      desc: "Browse content by type"           },
];

const OrbitalMenu = ({ onClose }) => {
  const { user }    = useAuth();
  const navigate    = useNavigate();
  const [rotation, setRotation]   = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [activeId, setActiveId]   = useState(null);

  /* ── Auto-rotate ── */
  useEffect(() => {
    if (!autoRotate) return;
    const id = setInterval(() => setRotation(r => (r + 0.35) % 360), 50);
    return () => clearInterval(id);
  }, [autoRotate]);

  /* ── Node position on the orbit ── */
  const getPos = (index, total) => {
    const angle  = ((index / total) * 360 + rotation) % 360;
    const radius = 165;
    const rad    = (angle * Math.PI) / 180;
    return {
      x:       radius * Math.cos(rad),
      y:       radius * Math.sin(rad),
      zIndex:  Math.round(100 + 50  * Math.cos(rad)),
      opacity: Math.max(0.45, Math.min(1, 0.45 + 0.55 * ((1 + Math.sin(rad)) / 2))),
    };
  };

  /* ── Click: first tap → expand card; second tap → navigate ── */
  const handleNode = (e, node) => {
    e.stopPropagation();
    if (activeId === node.id) {
      const dest = node.to ?? `/u/${user?.username}`;
      navigate(dest);
      onClose();
    } else {
      setActiveId(node.id);
      setAutoRotate(false);
    }
  };

  const handleOverlay = () => {
    if (activeId) { setActiveId(null); setAutoRotate(true); }
    else onClose();
  };

  return (
    <>
      <style>{STYLES}</style>

      {/* ── Dark overlay ── */}
      <div
        onClick={handleOverlay}
        style={{
          position: "fixed", inset: 0, zIndex: 1500,
          background: "rgba(0,0,0,0.82)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          animation: "orbIn 0.22s ease both",
        }}
      >
        {/* Close */}
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: "20px", right: "20px",
            width: "40px", height: "40px", borderRadius: "50%",
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.18)",
            color: "white", fontSize: "18px", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >✕</button>

        {/* Hint */}
        <div style={{
          position: "absolute", top: "24px",
          color: "rgba(255,255,255,0.25)", fontSize: "12px", fontWeight: "600",
          letterSpacing: "0.5px",
        }}>
          tap a node to explore
        </div>

        {/* ── Orbital stage ── */}
        <div
          onClick={e => e.stopPropagation()}
          style={{
            position: "relative", width: "380px", height: "380px",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          {/* Orbit ring */}
          <div style={{
            position: "absolute",
            width: "352px", height: "352px", borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.08)",
          }} />

          {/* Center globe */}
          <div style={{
            position: "relative", zIndex: 10,
            width: "62px", height: "62px", borderRadius: "50%",
            background: "linear-gradient(135deg,#7c3aed,#ec4899,#38bdf8)",
            display: "flex", alignItems: "center", justifyContent: "center",
            animation: "orbPulse 3s ease infinite",
            boxShadow: "0 0 40px rgba(124,58,237,0.55), 0 0 80px rgba(124,58,237,0.2)",
          }}>
            <div style={{
              position: "absolute", inset: "-8px", borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.15)",
              animation: "orbPing 1.2s ease infinite",
            }} />
            <div style={{
              position: "absolute", inset: "-18px", borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.08)",
              animation: "orbPing 1.2s ease infinite",
              animationDelay: "0.6s",
            }} />
            <span style={{ fontSize: "24px" }}>🌐</span>
          </div>

          {/* ── Nodes ── */}
          {NODES.map((node, i) => {
            const pos      = getPos(i, NODES.length);
            const isActive = activeId === node.id;

            return (
              <div
                key={node.id}
                onClick={e => handleNode(e, node)}
                style={{
                  position:   "absolute",
                  transform:  `translate(${pos.x}px, ${pos.y}px)`,
                  zIndex:     isActive ? 300 : pos.zIndex,
                  opacity:    isActive ? 1 : pos.opacity,
                  transition: "opacity 0.3s",
                  cursor:     "pointer",
                  display:    "flex",
                  flexDirection: "column",
                  alignItems: "center",
                }}
              >
                {/* Glow halo */}
                <div style={{
                  position: "absolute",
                  width: "64px", height: "64px", borderRadius: "50%",
                  background: `radial-gradient(circle, ${node.color}55, transparent 70%)`,
                  top: "-11px", left: "-11px",
                  animation: isActive ? "orbPulse 1s ease infinite" : "none",
                  pointerEvents: "none",
                }} />

                {/* Circle */}
                <div style={{
                  width: "42px", height: "42px", borderRadius: "50%",
                  background: isActive ? node.color : "rgba(8,8,8,0.9)",
                  border: `2px solid ${isActive ? node.color : "rgba(255,255,255,0.25)"}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "18px",
                  transform: isActive ? "scale(1.45)" : "scale(1)",
                  transition: "all 0.3s ease",
                  boxShadow: isActive ? `0 0 24px ${node.color}99` : "none",
                }}>
                  {node.icon}
                </div>

                {/* Label */}
                <div style={{
                  marginTop: "9px",
                  color: isActive ? "white" : "rgba(255,255,255,0.65)",
                  fontSize: "10px", fontWeight: "800",
                  letterSpacing: "0.8px", textTransform: "uppercase",
                  whiteSpace: "nowrap",
                  transform: isActive ? "scale(1.1)" : "scale(1)",
                  transition: "all 0.3s ease",
                }}>
                  {node.title}
                </div>

                {/* Popup card */}
                {isActive && (
                  <div style={{
                    position: "absolute",
                    top: "66px",
                    left: "50%",
                    transform: "translateX(-50%)",
                    width: "170px",
                    background: "rgba(8,8,8,0.96)",
                    backdropFilter: "blur(20px)",
                    border: `1px solid ${node.color}55`,
                    borderRadius: "14px",
                    padding: "14px 16px",
                    boxShadow: `0 12px 40px ${node.color}33`,
                    animation: "cardIn 0.2s ease both",
                    zIndex: 400,
                  }}>
                    {/* connector */}
                    <div style={{
                      position: "absolute", top: "-8px", left: "50%",
                      width: "1px", height: "8px",
                      background: `${node.color}77`,
                      transform: "translateX(-50%)",
                    }} />
                    <div style={{
                      color: node.color, fontSize: "9px",
                      fontWeight: "900", letterSpacing: "1px", marginBottom: "5px",
                    }}>
                      {node.title.toUpperCase()}
                    </div>
                    <div style={{
                      color: "rgba(255,255,255,0.72)", fontSize: "11.5px",
                      lineHeight: 1.45, marginBottom: "10px",
                    }}>
                      {node.desc}
                    </div>
                    <div style={{
                      display: "inline-flex", alignItems: "center", gap: "4px",
                      color: "rgba(255,255,255,0.35)", fontSize: "10px",
                    }}>
                      tap again to open →
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* User label */}
        {user && (
          <div style={{
            position: "absolute", bottom: "28px",
            color: "rgba(255,255,255,0.22)", fontSize: "12px", fontWeight: "600",
            letterSpacing: "0.3px",
          }}>
            {user.username}'s space ✦
          </div>
        )}
      </div>
    </>
  );
};

export default OrbitalMenu;

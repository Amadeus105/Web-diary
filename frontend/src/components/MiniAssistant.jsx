import { useState } from "react";
import OrbitalMenu from "./OrbitalMenu";

const STYLES = `
@keyframes pulseRing {
  0%   { transform: scale(1);    opacity: 0.55; }
  100% { transform: scale(1.65); opacity: 0;    }
}
`;

const MiniAssistant = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <style>{STYLES}</style>

      {/* ── Floating button ── */}
      <div style={{
        position: "fixed", bottom: "24px", right: "24px", zIndex: 2000,
      }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* Pulse ring when closed */}
          {!open && (
            <div style={{
              position: "absolute", inset: 0, borderRadius: "50%",
              background: "rgba(124,58,237,0.45)",
              animation: "pulseRing 2s ease-out infinite",
              pointerEvents: "none",
            }} />
          )}

          <button
            onClick={() => setOpen(v => !v)}
            title="Menu"
            style={{
              width: "56px", height: "56px", borderRadius: "50%",
              background: open
                ? "linear-gradient(135deg,#ef4444,#dc2626)"
                : "linear-gradient(135deg,#3b4fd8,#6c3fc7)",
              border: "none", cursor: "pointer",
              boxShadow: "0 6px 24px rgba(80,60,200,0.5)",
              transition: "transform 0.2s, background 0.3s",
              display: "flex", alignItems: "center", justifyContent: "center",
              padding: 0,
            }}
            onMouseEnter={e => e.currentTarget.style.transform = "scale(1.1)"}
            onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
          >
            {open ? (
              <span style={{ color: "white", fontSize: "20px", lineHeight: 1 }}>✕</span>
            ) : (
              /* Donut icon — matches the screenshot */
              <div style={{
                width: "38px", height: "38px", borderRadius: "50%",
                background: "linear-gradient(135deg,#4a5de8,#7c55d4)",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "inset 0 2px 6px rgba(0,0,0,0.25)",
              }}>
                <div style={{
                  width: "22px", height: "22px", borderRadius: "50%",
                  background: "radial-gradient(circle at 40% 35%, #c0c8e8, #8a95c0)",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
                }} />
              </div>
            )}
          </button>
        </div>
      </div>

      {/* ── Orbital menu overlay ── */}
      {open && <OrbitalMenu onClose={() => setOpen(false)} />}
    </>
  );
};

export default MiniAssistant;

import { useState, useEffect, useRef } from "react";

const STYLES = `
@keyframes letterRise {
  from { opacity: 0; transform: translateY(7px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes guideIn {
  from { opacity: 0; transform: scale(0.94) translateY(6px); }
  to   { opacity: 1; transform: scale(1)    translateY(0);   }
}
@keyframes guideOut {
  from { opacity: 1; transform: scale(1); }
  to   { opacity: 0; transform: scale(0.94); }
}
`;

const TIPS = [
  "🤖  AI Suggestions picks content just for you",
  "🎵  Song of the Day changes every 24 hours",
  "✨  Switch themes in the top-left menu",
  "🔍  Browse everything by type in the Catalog",
  "⭐  Rate what you finish — out of 10",
  "🤝  Add friends and see what they're watching",
  "💬  Chat with friends from the navbar",
  "💡  Got an idea? Drop a Wish in your menu",
  "📊  Your stats update live on the Home page",
  "🎮  Track games, books, movies, anime & more",
  "📋  Full history lives in the Completed page",
  "🎧  Music page holds your personal Top 100",
];

/* ── Zones: left margin / right margin / bottom corners ──
   Only used when there's enough screen space               */
const getZone = () => {
  const W = window.innerWidth;
  const H = window.innerHeight;

  // How wide is the main container? (Bootstrap caps at ~1140px)
  const contentW = Math.min(W, 1140);
  const sideW    = (W - contentW) / 2; // space on each side

  const zones = [];

  // Left margin — only if enough room
  if (sideW > 160) {
    zones.push({ x: 16, y: 120 + Math.random() * (H - 300) });
    zones.push({ x: 16, y: H - 260 });
  }

  // Right margin — only if enough room
  if (sideW > 160) {
    zones.push({ x: W - sideW + 8, y: 120 + Math.random() * (H - 300) });
    zones.push({ x: W - sideW + 8, y: H - 260 });
  }

  // If screen is narrow, fall back to bottom strip (left/right corners)
  if (zones.length === 0) {
    zones.push({ x: 12,       y: H - 200 });
    zones.push({ x: W - 260,  y: H - 200 });
  }

  return zones[Math.floor(Math.random() * zones.length)];
};

/* ── Typewriter ── */
const Typewriter = ({ text, delay, onDone }) => {
  const [chars, setChars] = useState([]);

  useEffect(() => {
    setChars([]);
    let i = 0;
    const id = setInterval(() => {
      if (i < text.length) {
        setChars(prev => [...prev, { ch: text[i], k: i }]);
        i++;
      } else {
        clearInterval(id);
        setTimeout(() => onDone?.(), 300);
      }
    }, delay);
    return () => clearInterval(id);
  }, [text]); // eslint-disable-line

  return (
    <>
      {chars.map(({ ch, k }) => (
        <span key={k} style={{ display: "inline-block", animation: "letterRise 0.18s ease both" }}>
          {ch === " " ? " " : ch}
        </span>
      ))}
    </>
  );
};

/* ── Main ── */
const FloatingGuide = () => {
  const [phase, setPhase]  = useState("hidden"); // hidden | typing | reading | fading
  const [pos,   setPos]    = useState({ x: 0, y: 0 });
  const [text,  setText]   = useState("");
  const tipIdx  = useRef(Math.floor(Math.random() * TIPS.length));
  const showRef = useRef(null);

  showRef.current = () => {
    const zone = getZone();
    const idx  = tipIdx.current % TIPS.length;
    tipIdx.current += 1;
    setPos(zone);
    setText(TIPS[idx]);
    setPhase("typing");
  };

  /* first show after 4s */
  useEffect(() => {
    const t = setTimeout(() => showRef.current(), 4000);
    return () => clearTimeout(t);
  }, []);

  /* after typing done → stay 5s → fade → next */
  const handleDone = () => {
    setPhase("reading");
    setTimeout(() => {
      setPhase("fading");
      setTimeout(() => {
        setPhase("hidden");
        setTimeout(() => showRef.current(), 8000 + Math.random() * 6000);
      }, 600);
    }, 5000);
  };

  if (phase === "hidden") return <style>{STYLES}</style>;

  return (
    <>
      <style>{STYLES}</style>
      <div
        style={{
          position:      "fixed",
          left:          pos.x,
          top:           pos.y,
          zIndex:        500,
          pointerEvents: "none",
          maxWidth:      "220px",
          animation:     phase === "fading" ? "guideOut 0.6s ease forwards" : "guideIn 0.3s ease both",
        }}
      >
        {/* Card */}
        <div style={{
          background:       "var(--block-bg)",
          backdropFilter:   "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderRadius:     "14px",
          border:           "1px solid var(--block-border)",
          padding:          "11px 15px",
          boxShadow:        "0 8px 32px rgba(0,0,0,0.18)",
        }}>
          {/* label */}
          <div style={{
            fontSize: "9px", fontWeight: "800", letterSpacing: "1px",
            color: "#7c3aed", marginBottom: "6px", opacity: 0.8,
          }}>
            GUIDE
          </div>

          <p style={{
            margin: 0,
            color:       "var(--text-color)",
            fontSize:    "12.5px",
            fontWeight:  "600",
            lineHeight:  1.55,
          }}>
            {phase === "typing" ? (
              <Typewriter text={text} delay={38} onDone={handleDone} />
            ) : (
              text
            )}
          </p>
        </div>
      </div>
    </>
  );
};

export default FloatingGuide;

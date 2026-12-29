import { useEffect, useMemo, useRef, useState } from "react";
import "./planetarium.css";

/* look — вид поверхности, size — диаметр, phase — место на орбите.
   Все планеты идут с одной скоростью, поэтому их подписи никогда не наезжают друг на друга. */
const PLANETS = [
  { id: "library", title: "Library", desc: "Everything you've finished, standing on shelves", to: () => "/completed",   look: "rock",  size: 34, color: "#d98b5f", phase: 0 },
  { id: "diary",   title: "Diary",   desc: "Your notebook: write, draw, turn the pages",      to: () => "/diary",       look: "bands", size: 44, color: "#9a6be0", phase: 135 },
  { id: "ai",      title: "Ask AI",  desc: "Plots without spoilers and what to try next",     to: () => "/suggestions", look: "ice",   size: 38, color: "#7fd0dd", phase: 270 },
  { id: "catalog", title: "Catalog", desc: "Find games, books, films and anime",              to: () => "/catalog",     look: "earth", size: 48, color: "#4f9f7a", phase: 45 },
  { id: "music",   title: "Music",   desc: "Your personal Top 100",                           to: () => "/music",       look: "ring",  size: 52, color: "#e2b76a", phase: 180 },
  { id: "chat",    title: "Chat",    desc: "Messages with your friends",                      to: () => "/chat",        look: "bands", size: 42, color: "#d8667f", phase: 315 },
  { id: "profile", title: "Profile", desc: "What other people see about you",                 to: (user) => `/u/${user?.username}`, look: "rock", size: 36, color: "#8f9fc4", phase: 90 },
];
const TILT = -9;                      // наклон всей системы, градусы
const SPEED = 5;                      // градусов в секунду
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Звёзды: положение постоянное (простой генератор с зерном), чтобы небо не прыгало при перерисовке. */
const makeStars = (count) => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => ({
    x: next() * 100, y: next() * 100, r: 0.5 + next() ** 3 * 1.5, o: 0.25 + next() * 0.65, blink: i % 9 === 0, d: next() * 5,
  }));
};

/**
 * Планетарий. С onPick это меню: планеты — кнопки. Без onPick — живой фон (страница входа).
 */
const Planetarium = ({ user, onPick, sunLabel = "Home" }) => {
  const rootRef   = useRef(null);
  const planetRef = useRef([]);
  const orbitRef  = useRef([]);
  const activeRef = useRef(null);
  const [active, setActive] = useState(null);
  const stars = useMemo(() => makeStars(170), []);
  activeRef.current = active;

  useEffect(() => {
    const root = rootRef.current;
    const still = reducedMotion();
    const tilt = (TILT * Math.PI) / 180;
    let orbits = [], k = 1, angle = 20, speed = still ? 0 : SPEED, last = performance.now(), frame = 0;

    const place = () => {
      PLANETS.forEach((p, i) => {
        const el = planetRef.current[i];
        if (!el || !orbits[i]) return;
        const a = ((angle + p.phase) * Math.PI) / 180;
        const x0 = Math.cos(a) * orbits[i].rx, y0 = Math.sin(a) * orbits[i].ry;
        const x = x0 * Math.cos(tilt) - y0 * Math.sin(tilt), y = x0 * Math.sin(tilt) + y0 * Math.cos(tilt);
        const depth = (Math.sin(a) + 1) / 2;               // 0 — за солнцем, 1 — перед ним
        const d = Math.hypot(x, y) || 1;
        el.style.transform = `translate(${x}px, ${y}px) scale(${k * (0.74 + depth * 0.4)})`;
        el.style.zIndex = Math.sin(a) > 0 ? 20 + Math.round(depth * 10) : 5 + Math.round(depth * 4);
        // свет приходит от солнца, то есть из центра
        el.style.setProperty("--lx", (-x / d).toFixed(3));
        el.style.setProperty("--ly", (-y / d).toFixed(3));
      });
    };

    const measure = () => {
      const { width, height } = root.getBoundingClientRect();
      const rx = Math.min(width * 0.43, 600), ry = Math.min(height * 0.37, rx > 300 ? rx * 0.52 : rx * 1.45);
      k = Math.min(1.15, Math.max(0.74, Math.min(rx / 430, ry / 210)));
      root.style.setProperty("--k", k);
      orbits = PLANETS.map((_, i) => {
        const part = 0.36 + (0.64 * i) / (PLANETS.length - 1);
        return { rx: rx * part, ry: ry * part };
      });
      orbits.forEach((o, i) => {
        orbitRef.current[i]?.setAttribute("rx", o.rx);
        orbitRef.current[i]?.setAttribute("ry", o.ry);
      });
      place();
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // под курсором система плавно останавливается, чтобы по планете было легко попасть
      const target = activeRef.current ? 0 : SPEED;
      speed += (target - speed) * Math.min(1, dt * 5);
      angle = (angle + speed * dt) % 360;
      place();
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(measure);
    observer.observe(root);
    measure();
    if (!still) frame = requestAnimationFrame(tick);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  const current = PLANETS.find((p) => p.id === active);
  const Body = onPick ? "button" : "div";
  const handlers = (id) => onPick ? {
    onPointerEnter: () => setActive(id), onPointerLeave: () => setActive(null),
    onFocus: () => setActive(id), onBlur: () => setActive(null),
  } : {};

  return (
    <div ref={rootRef} className={`pl ${onPick ? "is-menu" : "is-scene"}`} aria-hidden={onPick ? undefined : true}>
      <div className="pl-sky" aria-hidden="true">
        {stars.map((s, i) => (
          <i key={i} className={s.blink ? "is-blink" : ""}
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2, opacity: s.o, animationDelay: `${s.d}s` }} />
        ))}
      </div>

      <div className="pl-center">
        <svg className="pl-orbits" aria-hidden="true">
          <g transform={`rotate(${TILT})`}>
            {PLANETS.map((p, i) => (
              <ellipse key={p.id} ref={(el) => { orbitRef.current[i] = el; }} className={active === p.id ? "is-on" : ""} />
            ))}
          </g>
        </svg>

        <Body className="pl-sun" {...(onPick ? { type: "button", onClick: () => onPick("/"), "aria-label": "Home" } : {})} {...handlers("home")}>
          <span>{sunLabel}</span>
        </Body>

        {PLANETS.map((p, i) => (
          <Body key={p.id} ref={(el) => { planetRef.current[i] = el; }}
            className={`pl-planet is-${p.look} ${active === p.id ? "is-on" : ""}`}
            style={{ "--d": `${p.size}px`, "--c": p.color }}
            {...(onPick ? { type: "button", onClick: () => onPick(p.to(user)) } : {})} {...handlers(p.id)}>
            <span className="pl-ball"><i /></span>
            <span className="pl-name">{p.title}</span>
          </Body>
        ))}
      </div>

      {onPick && (
        <p className="pl-caption" aria-live="polite">
          {current ? current.desc : active === "home" ? "Back to your main page" : "Pick a planet"}
        </p>
      )}
    </div>
  );
};

export default Planetarium;

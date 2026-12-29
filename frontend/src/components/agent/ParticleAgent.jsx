import { useEffect, useRef } from "react";

/* Силуэт как тело вращения: [y, полуширина, полуглубина]. y: -1 макушка, 1 низ плеч. */
const PROFILE = [
  [-0.98, 0.012, 0.012], [-0.965, 0.085, 0.1], [-0.92, 0.165, 0.19], [-0.84, 0.235, 0.275], [-0.74, 0.277, 0.325],
  [-0.62, 0.294, 0.345], [-0.5, 0.29, 0.34], [-0.38, 0.27, 0.325], [-0.27, 0.232, 0.29], [-0.19, 0.187, 0.24],
  [-0.13, 0.152, 0.185], [-0.06, 0.14, 0.155], [0.03, 0.144, 0.155], [0.1, 0.178, 0.165], [0.17, 0.27, 0.185],
  [0.25, 0.42, 0.215], [0.33, 0.55, 0.245], [0.42, 0.635, 0.27], [0.53, 0.685, 0.29], [0.7, 0.71, 0.3], [0.98, 0.72, 0.3],
];
const NECK = -0.1;       // выше — голова
const MOUTH_Y = -0.3;

const STATES = {
  idle:      { spin: 0.10, wave: 0,    jitter: 0,    halo: 0,    glow: 1,    rgb: [233, 224, 250] },
  listening: { spin: 0.22, wave: 0.1,  jitter: 0,    halo: 0.12, glow: 1.15, rgb: [190, 214, 255] },
  thinking:  { spin: 1.7,  wave: 0.12, jitter: 0,    halo: 1,    glow: 1.1,  rgb: [201, 164, 255] },
  speaking:  { spin: 0.18, wave: 1,    jitter: 0,    halo: 0.05, glow: 1.25, rgb: [246, 220, 163] },
  error:     { spin: 0.05, wave: 0,    jitter: 1,    halo: 0,    glow: 0.95, rgb: [255, 132, 118] },
};
const LEVELS = 14;
const TOP = PROFILE[0][0];

/** Плавная кривая через точки профиля (Эрмит): ширина, глубина и их производные по y. */
const slope = (i, k) => {
  const a = PROFILE[Math.max(0, i - 1)], b = PROFILE[Math.min(PROFILE.length - 1, i + 1)];
  return (b[k] - a[k]) / (b[0] - a[0]);
};
const sampleProfile = (y) => {
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++;
  const p0 = PROFILE[i - 1], p1 = PROFILE[i], h = p1[0] - p0[0];
  const t = Math.min(1, Math.max(0, (y - p0[0]) / h)), t2 = t * t, t3 = t2 * t;
  const at = (k) => {
    const m0 = slope(i - 1, k) * h, m1 = slope(i, k) * h;
    return [
      Math.max(0.01, (2 * t3 - 3 * t2 + 1) * p0[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * p1[k] + (t3 - t2) * m1),
      ((6 * t2 - 6 * t) * (p0[k] - p1[k]) + (3 * t2 - 4 * t + 1) * m0 + (3 * t2 - 2 * t) * m1) / h,
    ];
  };
  const [w, dw] = at(1), [d, dd] = at(2);
  return [w, d, dw, dd];
};

const buildParticles = (count) => {
  // частиц на высоте y столько, какова там окружность, иначе голова вышла бы плотнее плеч
  const steps = 240, cdf = [0];
  for (let i = 1; i <= steps; i++) {
    const [w, d, dw] = sampleProfile(TOP + ((1 - TOP) * i) / steps);
    cdf.push(cdf[i - 1] + (w + d) * Math.min(2.4, Math.hypot(1, dw)));
  }
  const total = cdf[steps];
  const f = (n) => new Float32Array(n);
  const p = { n: count, y: f(count), a: f(count), w: f(count), d: f(count), dw: f(count), dd: f(count), seed: f(count) };
  for (let i = 0; i < count; i++) {
    const target = Math.random() * total;
    let lo = 0, hi = steps;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid; else hi = mid; }
    const y = TOP + ((1 - TOP) * (lo + (target - cdf[lo]) / (cdf[hi] - cdf[lo]))) / steps;
    const [w, d, dw, dd] = sampleProfile(y);
    p.y[i] = y; p.a[i] = Math.random() * Math.PI * 2; p.seed[i] = Math.random();
    p.w[i] = w; p.d[i] = d; p.dw[i] = dw; p.dd[i] = dd;
  }
  return p;
};

/** Бюст из частиц. state меняет движение и цвет, переходы плавные. */
const ParticleAgent = ({ state = "idle" }) => {
  const canvasRef = useRef(null);
  const stateRef  = useRef(state);
  const drawRef   = useRef(null);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const p = buildParticles(window.innerWidth < 700 ? 6000 : 12500);
    const buckets = Array.from({ length: LEVELS }, () => new Float32Array(p.n * 3));
    const sizes = new Int32Array(LEVELS);
    const cur = { ...STATES.idle, rgb: [...STATES.idle.rgb] };
    let W = 0, H = 0, dpr = 1, phase = 0, time = 0, yaw = 0, aim = 0, last = performance.now(), frame = 0, visible = true;

    const draw = (dt) => {
      const goal = STATES[stateRef.current] ?? STATES.idle;
      const ease = still ? 1 : 1 - Math.exp(-dt * 4);
      ["spin", "wave", "jitter", "halo", "glow"].forEach((k) => { cur[k] += (goal[k] - cur[k]) * ease; });
      cur.rgb = cur.rgb.map((c, i) => c + (goal.rgb[i] - c) * ease);
      time += dt;
      phase += dt * cur.spin;
      yaw += (aim + Math.sin(time * 0.45) * 0.22 - yaw) * Math.min(1, dt * 3);

      ctx.clearRect(0, 0, W, H);
      const scale = Math.min(W / 1.6, H / 1.98);
      const cx = W / 2, cy = H / 2 + scale * 0.02, sy = Math.sin(yaw), cyw = Math.cos(yaw);
      const breath = 1 + Math.sin(time * 1.3) * 0.008;
      const dot = Math.max(1.1, dpr * 1.15);
      sizes.fill(0);

      for (let i = 0; i < p.n; i++) {
        const y0 = p.y[i], seed = p.seed[i], head = y0 < NECK;
        const a = p.a[i] + (head ? phase * (0.6 + 0.4 * Math.sin(y0 * 9)) : phase * 0.08);
        const ca = Math.cos(a), sa = Math.sin(a), w = p.w[i], d = p.d[i];
        let r = breath, y = y0;

        if (head && cur.halo > 0.01 && seed < 0.24) {
          // часть частиц поднимается над головой и кружит, пока агент думает
          const lift = cur.halo * (0.1 + 0.5 * Math.abs(Math.sin(time * 0.7 + seed * 60)));
          r += lift * 0.95;
          y -= lift * 0.13 * Math.sin(seed * 90 + time);
        }
        if (cur.wave > 0.01) {
          const dist = Math.hypot(y0 - MOUTH_Y, w * (1 - sa) * 0.8);
          r += Math.sin(dist * 20 - time * 9) * 0.07 * cur.wave * Math.exp(-dist * 1.7);
        }

        const x1 = ca * w * r, z1 = sa * d * r;
        let x = x1 * cyw + z1 * sy;
        // нормаль поверхности: край силуэта светится сильнее середины
        const nx = ca / w, nz = sa / d, ny = -(ca * ca * p.dw[i] / w + sa * sa * p.dd[i] / d);
        const len = Math.hypot(nx, ny, nz) || 1;
        const rim = 1 - Math.abs(-nx * sy + nz * cyw) / len;
        if (cur.jitter > 0.01) {
          const tear = Math.sin(y0 * 34 + time * 23) > 0.72 ? 0.09 : 0.012;
          x += (Math.random() - 0.5) * tear * cur.jitter;
        }

        let light = (0.13 + 1.05 * rim * rim * rim) * cur.glow * (0.6 + seed * 0.65);
        if (y0 > 0.52) light *= Math.max(0, 1 - (y0 - 0.52) / 0.46) ** 1.3;   // плечи растворяются книзу
        const level = Math.min(LEVELS - 1, Math.floor(light * LEVELS));
        if (level < 0 || light < 0.03) continue;
        const b = buckets[level], n = sizes[level];
        b[n] = cx + x * scale; b[n + 1] = cy + y * scale; b[n + 2] = seed > 0.93 ? dot * 1.7 : dot;
        sizes[level] = n + 3;
      }

      const [r, g, bl] = cur.rgb.map(Math.round);
      for (let l = 0; l < LEVELS; l++) {
        ctx.fillStyle = `rgba(${r},${g},${bl},${(l + 1) / LEVELS})`;
        const b = buckets[l];
        for (let j = 0; j < sizes[l]; j += 3) ctx.fillRect(b[j], b[j + 1], b[j + 2], b[j + 2]);
      }
    };
    drawRef.current = () => { if (still) draw(0); };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      frame = requestAnimationFrame(tick);
    };
    const start = () => { if (!frame && visible && !still) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const resize = new ResizeObserver(() => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.width = Math.round(canvas.clientWidth * dpr);
      H = canvas.height = Math.round(canvas.clientHeight * dpr);
      draw(0);
    });
    resize.observe(canvas);
    // вне экрана не рисуем
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); else stop(); });
    seen.observe(canvas);
    const onMove = (e) => {
      const box = canvas.getBoundingClientRect();
      aim = Math.max(-0.5, Math.min(0.5, (e.clientX - box.left - box.width / 2) / window.innerWidth));
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => { stop(); resize.disconnect(); seen.disconnect(); window.removeEventListener("pointermove", onMove); };
  }, []);

  useEffect(() => { drawRef.current?.(); }, [state]);

  return <canvas ref={canvasRef} className="agent-canvas" aria-hidden="true" />;
};

export default ParticleAgent;

import { useCallback, useEffect, useRef, useState } from "react";
import { PAGE_H, PAGE_W } from "./helpers";

const DENSITY = 1.5; // холст плотнее страницы, чтобы линии не мылились

const newCanvas = () => {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * DENSITY;
  canvas.height = PAGE_H * DENSITY;
  return canvas;
};

const paintStroke = (ctx, { tool, color, size, points }) => {
  ctx.save();
  ctx.scale(DENSITY, DENSITY);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  if (tool === "marker") {
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = size * 5;
  } else if (tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = size * 5;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  // Кривая через середины отрезков: линия гладкая даже при быстром движении
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
    ctx.quadraticCurveTo(points[i].x, points[i].y, mid.x, mid.y);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y + (points.length === 1 ? 0.01 : 0)); // одиночный клик оставляет точку
  ctx.stroke();
  ctx.restore();
};

/* Холст поверх страницы. Монтируется только в режиме рисования. */
const DrawLayer = ({ pageId, drawing, tool, color, size, onSave, registerApi, onHistory }) => {
  const canvasRef = useRef(null);
  const base = useRef(null);      // исходный рисунок
  const committed = useRef(null); // исходный рисунок + законченные линии
  const strokes = useRef([]);
  const undone = useRef([]);
  const current = useRef(null);
  const initial = useRef(drawing);
  const [ready, setReady] = useState(false);

  const show = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(committed.current, 0, 0);
    if (current.current) paintStroke(ctx, current.current);
  }, []);

  const commit = useCallback(() => {
    show();
    onHistory(pageId, strokes.current.length, undone.current.length);
    const lastClear = strokes.current.map((s) => s.tool).lastIndexOf("clear");
    const blank = strokes.current.length ? lastClear === strokes.current.length - 1 : !initial.current;
    onSave(pageId, { drawing_data: blank ? "" : canvasRef.current.toDataURL("image/webp", 0.92) });
  }, [show, onHistory, onSave, pageId]);

  const addToCommitted = (stroke) => {
    const ctx = committed.current.getContext("2d");
    if (stroke.tool === "clear") ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    else paintStroke(ctx, stroke);
  };

  const rebuild = useCallback(() => {
    const ctx = committed.current.getContext("2d");
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(base.current, 0, 0);
    strokes.current.forEach(addToCommitted);
  }, []);

  useEffect(() => {
    let cancelled = false;
    base.current = newCanvas();
    committed.current = newCanvas();
    const start = () => { if (!cancelled) { rebuild(); show(); setReady(true); } };
    if (!initial.current) { start(); return () => { cancelled = true; }; }
    const img = new Image();
    img.onload = () => {
      base.current.getContext("2d").drawImage(img, 0, 0, base.current.width, base.current.height);
      start();
    };
    img.onerror = start;
    img.src = initial.current;
    return () => { cancelled = true; };
  }, [rebuild, show]);

  useEffect(() => registerApi(pageId, {
    undo() {
      if (!strokes.current.length) return;
      undone.current.push(strokes.current.pop());
      rebuild();
      commit();
    },
    redo() {
      if (!undone.current.length) return;
      strokes.current.push(undone.current.pop());
      rebuild();
      commit();
    },
    clear() {
      strokes.current.push({ tool: "clear" });
      undone.current = [];
      rebuild();
      commit();
    },
  }), [pageId, registerApi, rebuild, commit]);

  const point = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PAGE_W,
      y: ((e.clientY - rect.top) / rect.height) * PAGE_H,
    };
  };

  const onPointerDown = (e) => {
    if (!ready || current.current || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    current.current = { tool, color, size, points: [point(e)], pointerId: e.pointerId };
    show();
  };
  const onPointerMove = (e) => {
    if (current.current?.pointerId !== e.pointerId) return;
    const events = e.nativeEvent.getCoalescedEvents?.() || [];
    (events.length ? events : [e]).forEach((ev) => current.current.points.push(point(ev)));
    show();
  };
  const onPointerEnd = (e) => {
    const stroke = current.current;
    if (stroke?.pointerId !== e.pointerId) return;
    current.current = null;
    strokes.current.push(stroke);
    undone.current = [];
    addToCommitted(stroke);
    commit();
  };

  return (
    <>
      {!ready && drawing && <img className="dj-drawing" src={drawing} alt="" />}
      <canvas
        ref={canvasRef}
        className={`dj-canvas ${tool === "eraser" ? "is-eraser" : ""}`}
        width={PAGE_W * DENSITY}
        height={PAGE_H * DENSITY}
        aria-label="Холст для рисования"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      />
    </>
  );
};

export default DrawLayer;

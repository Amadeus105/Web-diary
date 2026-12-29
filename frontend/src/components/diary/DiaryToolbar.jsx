import { useEffect, useRef, useState } from "react";
import {
  IoArrowRedo, IoArrowUndo, IoBrushOutline, IoCloudDoneOutline, IoCloudOfflineOutline, IoCloudUploadOutline,
  IoClose, IoCreateOutline, IoListOutline, IoPencil, IoTodayOutline, IoTrashOutline,
} from "react-icons/io5";
import { FaEraser, FaHighlighter } from "react-icons/fa";
import { BRUSH_COLORS, FONTS, HIGHLIGHTS, TEXT_COLORS, fontStack } from "./helpers";

const STATUS = {
  saved: { icon: <IoCloudDoneOutline />, text: "Сохранено" },
  pending: { icon: <IoCloudUploadOutline />, text: "Сохраняю…" },
  saving: { icon: <IoCloudUploadOutline />, text: "Сохраняю…" },
  error: { icon: <IoCloudOfflineOutline />, text: "Не сохранено, повторить" },
};

/* mousedown не забирает фокус у текста, поэтому выделение не слетает */
const keepFocus = (e) => e.preventDefault();

const Tool = ({ label, on, children, ...rest }) => (
  <button type="button" className={`dj-tool ${on ? "is-on" : ""}`} title={label} aria-label={label}
    aria-pressed={on} onMouseDown={keepFocus} {...rest}>
    {children}
  </button>
);

const Swatches = ({ colors, value, onPick, label }) => colors.map((c) => (
  <button key={c} type="button" className={`dj-swatch ${value === c ? "is-on" : ""}`} style={{ "--c": c }}
    aria-label={`${label} ${c}`} onMouseDown={keepFocus} onClick={() => onPick(c)} />
));

const DiaryToolbar = ({
  mode, setMode, brush, setBrush, font, color, status, history,
  onFormat, onStyle, onUndo, onRedo, onClear, onToday, onContents, onRetry, onClose,
}) => {
  const [open, setOpen] = useState(null); // "font" | "color" | null
  const [wholePage, setWholePage] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) setOpen(null); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const pick = (prop, value) => { onStyle(prop, value, wholePage); setOpen(null); };
  const scope = (
    <label className="dj-scope" onMouseDown={keepFocus}>
      <input type="checkbox" checked={wholePage} onChange={(e) => setWholePage(e.target.checked)} />
      Для всей страницы
    </label>
  );
  const s = STATUS[status];

  return (
    <div className="dj-toolbar" role="toolbar" aria-label="Инструменты дневника" ref={ref}>
      <div className="dj-group">
        <Tool label="Оглавление и календарь" onClick={onContents}><IoListOutline /></Tool>
        <button type="button" className="dj-tool has-text" onClick={onToday} title="Открыть или начать запись за сегодня">
          <IoTodayOutline /> <span>Сегодня</span>
        </button>
      </div>

      <div className="dj-group dj-switch">
        <button type="button" className={`dj-tool has-text ${mode === "write" ? "is-on" : ""}`}
          aria-pressed={mode === "write"} onClick={() => setMode("write")}>
          <IoCreateOutline /> <span>Писать</span>
        </button>
        <button type="button" className={`dj-tool has-text ${mode === "draw" ? "is-on" : ""}`}
          aria-pressed={mode === "draw"} onClick={() => { setOpen(null); setMode("draw"); }}>
          <IoBrushOutline /> <span>Рисовать</span>
        </button>
      </div>

      {mode === "write" ? (
        <div className="dj-group">
          <Tool label="Жирный (Ctrl+B)" onClick={() => onFormat("bold")}><b>Ж</b></Tool>
          <Tool label="Курсив (Ctrl+I)" onClick={() => onFormat("italic")}><i>К</i></Tool>
          <Tool label="Подчёркнутый (Ctrl+U)" onClick={() => onFormat("underline")}><u>Ч</u></Tool>
          <div className="dj-anchor">
            <Tool label="Шрифт" on={open === "font"} onClick={() => setOpen(open === "font" ? null : "font")}>
              <span style={{ fontFamily: fontStack(font), fontSize: 19 }}>Аа</span>
            </Tool>
            {open === "font" && (
              <div className="dj-pop dj-pop-list">
                {FONTS.map((f) => (
                  <button key={f} type="button" className={f === font ? "is-on" : ""} style={{ fontFamily: fontStack(f) }}
                    onMouseDown={keepFocus} onClick={() => pick("fontFamily", f)}>
                    Мой дневник <small>{f}</small>
                  </button>
                ))}
                {scope}
              </div>
            )}
          </div>
          <div className="dj-anchor">
            <Tool label="Цвет чернил и маркер" on={open === "color"} onClick={() => setOpen(open === "color" ? null : "color")}>
              <span className="dj-ink" style={{ "--c": color }} />
            </Tool>
            {open === "color" && (
              <div className="dj-pop">
                <p>Чернила</p>
                <div className="dj-row"><Swatches colors={TEXT_COLORS} value={color} label="Чернила" onPick={(c) => pick("color", c)} /></div>
                <p>Маркер</p>
                <div className="dj-row">
                  <Swatches colors={HIGHLIGHTS} label="Маркер" onPick={(c) => { onStyle("backgroundColor", c, false); setOpen(null); }} />
                  <button type="button" className="dj-swatch is-none" aria-label="Убрать маркер" title="Убрать маркер"
                    onMouseDown={keepFocus} onClick={() => { onStyle("backgroundColor", "transparent", false); setOpen(null); }} />
                </div>
                {scope}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="dj-group">
          <Tool label="Ручка" on={brush.tool === "pen"} onClick={() => setBrush({ tool: "pen" })}><IoPencil /></Tool>
          <Tool label="Маркер" on={brush.tool === "marker"} onClick={() => setBrush({ tool: "marker" })}><FaHighlighter size={14} /></Tool>
          <Tool label="Ластик" on={brush.tool === "eraser"} onClick={() => setBrush({ tool: "eraser" })}><FaEraser size={15} /></Tool>
          <span className="dj-sep" />
          <Swatches colors={BRUSH_COLORS} value={brush.color} label="Цвет" onPick={(c) => setBrush({ color: c, tool: brush.tool === "eraser" ? "pen" : brush.tool })} />
          <input type="range" min={1} max={12} value={brush.size} aria-label="Толщина" title="Толщина"
            onChange={(e) => setBrush({ size: Number(e.target.value) })} />
          <span className="dj-sep" />
          <Tool label="Отменить (Ctrl+Z)" disabled={!history.undo} onClick={onUndo}><IoArrowUndo /></Tool>
          <Tool label="Вернуть (Ctrl+Shift+Z)" disabled={!history.redo} onClick={onRedo}><IoArrowRedo /></Tool>
          <Tool label="Стереть рисунок" onClick={onClear}><IoTrashOutline /></Tool>
        </div>
      )}

      <div className="dj-group">
        <button type="button" className={`dj-status is-${status}`} disabled={status !== "error"} onClick={onRetry} aria-live="polite">
          {s.icon} <span>{s.text}</span>
        </button>
        <Tool label="Закрыть дневник" onClick={onClose}><IoClose /></Tool>
      </div>
    </div>
  );
};

export default DiaryToolbar;

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoAdd, IoChevronBack, IoChevronForward } from "react-icons/io5";
import { useAuth } from "../context/AuthContext";
import { addDiaryPage, deleteDiaryPage, getDiaryPages, updateDiaryPage } from "../services/api";
import { toast } from "../components/Toast";
import DiaryContents from "../components/diary/DiaryContents";
import DiaryToolbar from "../components/diary/DiaryToolbar";
import Sheet from "../components/diary/Sheet";
import { applyInlineStyle, clearInlineStyle } from "../components/diary/richText";
import { createSaveQueue } from "../components/diary/saveQueue";
import {
  PAGE_H, PAGE_W, TEXT_COLORS, buildSlots, entryDate, formatDay, plural, streak, todayISO,
} from "../components/diary/helpers";
import "../components/diary/diary.css";

// Рукописные шрифты нужны только здесь, поэтому не задерживают остальные страницы
if (!document.getElementById("diary-fonts")) {
  const link = document.createElement("link");
  link.id = "diary-fonts";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@400..700&family=Bad+Script&family=Marck+Script&family=Neucha&family=Pangolin&family=Shantell+Sans:wght@400;700&family=Kalam&family=Patrick+Hand&family=Shadows+Into+Light&family=Dancing+Script:wght@600&display=swap";
  document.head.appendChild(link);
}

const FLIP_MS = 800;
const SPREAD_MIN_WIDTH = 860; // уже этого показываем одну страницу вместо разворота
const COVER = -1;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Очередь живёт дольше самой страницы: уход с неё не обрывает сохранение */
const queue = createSaveQueue({
  save: updateDiaryPage,
  onReject: () => toast.error("Не удалось сохранить изменения на странице"),
});

const useBookSize = () => {
  const ref = useRef(null);
  const [size, setSize] = useState({ spread: true, scale: 0.7 });
  useEffect(() => {
    const node = ref.current;
    const measure = () => {
      const width = node.clientWidth;
      const spread = width >= SPREAD_MIN_WIDTH;
      const byWidth = (width - 24) / (PAGE_W * (spread ? 2 : 1));
      const byHeight = Math.max(0.6, (window.innerHeight - 232) / PAGE_H);
      setSize({ spread, scale: Math.min(byWidth, spread ? byHeight : Math.max(byHeight, 0.75), 1.1) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  return [ref, size];
};

const Cover = ({ name, count, onOpen }) => (
  <button type="button" className="dj-cover" onClick={onOpen} disabled={!onOpen} aria-label="Открыть дневник">
    <span className="dj-cover-frame">
      <span className="dj-cover-title">Дневник</span>
      <span className="dj-cover-name">{name}</span>
    </span>
    <span className="dj-cover-hint">
      {count ? `${count} ${plural(count, "запись", "записи", "записей")}` : "Начать первую запись"}
    </span>
    <span className="dj-elastic" />
  </button>
);

const Flyleaf = ({ name, pages }) => {
  const days = streak(pages);
  return (
    <div className="dj-sheet dj-flyleaf">
      <div className="dj-bookplate">
        <small>Этот дневник ведёт</small>
        <strong>{name}</strong>
        {pages.length > 0 && (
          <dl>
            <div><dt>Записей</dt><dd>{pages.length}</dd></div>
            <div><dt>Дней подряд</dt><dd>{days}</dd></div>
          </dl>
        )}
      </div>
    </div>
  );
};

const AddSheet = ({ onAdd, busy }) => (
  <div className="dj-sheet paper-lined dj-add">
    <button type="button" onClick={onAdd} disabled={!onAdd || busy}>
      <IoAdd />
      <span>Начать новый лист</span>
    </button>
  </div>
);

const DiaryBook = () => {
  const { user } = useAuth();
  const [boxRef, { spread, scale }] = useBookSize();

  const [pages, setPages] = useState([]);
  const [load, setLoad] = useState("loading"); // loading | ready | error
  const [slot, setSlot] = useState(COVER);
  const [flip, setFlip] = useState(null);      // { from, to }
  const [target, setTarget] = useState(null);  // id страницы, к которой надо перейти
  const [focusId, setFocusId] = useState(null);
  const [mode, setMode] = useState("write");
  const [brush, setBrushState] = useState({ tool: "pen", color: "#2a2a3a", size: 3 });
  const [contentsOpen, setContentsOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [adding, setAdding] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [history, setHistory] = useState({ id: null, undo: 0, redo: 0 });
  const [status, setStatus] = useState(queue.status());

  const editor = useRef(null);     // { id, node, range } последнего текста, где стоял курсор
  const drawApis = useRef(new Map());
  const flipTimer = useRef(null);

  /* ── Загрузка и сохранение ── */
  const fetchPages = useCallback(async () => {
    setLoad("loading");
    try {
      await queue.flush(); // сначала досохранить то, что осталось с прошлого захода
      setPages(await getDiaryPages());
      setLoad("ready");
    } catch {
      setLoad("error");
    }
  }, []);

  useEffect(() => { fetchPages(); }, [fetchPages]);
  useEffect(() => queue.subscribe(setStatus), []);
  useEffect(() => {
    const flushHidden = () => { if (document.visibilityState === "hidden") queue.flush(); };
    const warn = (e) => { if (queue.hasUnsaved()) { queue.flush(); e.preventDefault(); } };
    document.addEventListener("visibilitychange", flushHidden);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", flushHidden);
      window.removeEventListener("beforeunload", warn);
      clearTimeout(flipTimer.current);
      queue.flush();
    };
  }, []);

  // Фон «стола» нужен только на этой странице
  useEffect(() => {
    document.documentElement.setAttribute("data-page", "diary");
    return () => document.documentElement.removeAttribute("data-page");
  }, []);

  const patchPage = useCallback((id, patch) => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    queue.push(id, patch);
  }, []);

  /* ── Листание ── */
  const slots = useMemo(() => buildSlots(pages, spread), [pages, spread]);
  const normalize = useCallback((s) => {
    if (s <= COVER) return COVER;
    const last = Math.min(s, slots.length - 1);
    return spread ? last - (last % 2) : last;
  }, [slots.length, spread]);

  const position = normalize(slot);
  const step = spread ? 2 : 1;
  const isOpen = flip ? flip.to !== COVER : position !== COVER;
  const canNext = normalize(position + step) > position;

  const flipTo = useCallback((next) => {
    const to = normalize(next);
    if (flip || to === position) return;
    if (reducedMotion()) { setSlot(to); return; }
    setFlip({ from: position, to });
    flipTimer.current = setTimeout(() => { setSlot(to); setFlip(null); }, FLIP_MS);
  }, [flip, normalize, position]);

  // Переход к странице по id: ждёт, пока новая страница появится в списке
  useEffect(() => {
    if (target === null || flip) return;
    const index = pages.findIndex((p) => p.id === target);
    if (index === -1) return;
    setTarget(null);
    flipTo(index + 1);
  }, [target, pages, flip, flipTo]);

  const addPage = useCallback(async (fields = {}) => {
    if (adding) return;
    setAdding(true);
    try {
      const last = pages[pages.length - 1];
      const page = await addDiaryPage({
        entry_date: todayISO(),
        // Новый лист продолжает стиль предыдущего
        ...(last && { font: last.font, text_color: last.text_color, paper: last.paper }),
        ...fields,
      });
      setPages((prev) => {
        const index = fields.after_id ? prev.findIndex((p) => p.id === fields.after_id) + 1 : prev.length;
        return [...prev.slice(0, index), page, ...prev.slice(index)];
      });
      setMode("write");
      setFocusId(page.id);
      setTarget(page.id);
    } catch {
      toast.error("Не удалось добавить страницу");
    } finally {
      setAdding(false);
    }
  }, [adding, pages]);

  const continuePage = useCallback((page) => addPage({
    after_id: page.id, entry_date: entryDate(page), font: page.font, text_color: page.text_color, paper: page.paper,
  }), [addPage]);

  const openDay = useCallback((iso) => {
    setContentsOpen(false);
    const found = pages.filter((p) => entryDate(p) === iso).pop();
    if (found) { setFocusId(null); setTarget(found.id); } else addPage({ entry_date: iso });
  }, [pages, addPage]);

  const openBook = useCallback(() => {
    if (pages.length) setTarget(pages[pages.length - 1].id);
    else addPage();
  }, [pages, addPage]);

  const confirmDelete = async () => {
    const { id } = toDelete;
    setToDelete(null);
    queue.drop(id);
    try {
      await deleteDiaryPage(id);
      setPages((prev) => prev.filter((p) => p.id !== id));
      if (editor.current?.id === id) editor.current = null;
    } catch {
      toast.error("Не удалось удалить страницу");
    }
  };

  /* ── Какие страницы сейчас перед глазами ── */
  const visible = useMemo(() => (position === COVER ? [] : slots.slice(position, position + step))
    .filter((s) => s.type === "page").map((s) => s.page), [slots, position, step]);
  const active = visible.find((p) => p.id === activeId) || visible[visible.length - 1];

  /* ── Оформление текста ── */
  const handleActivate = useCallback((id, node) => {
    editor.current = { id, node, range: null };
    setActiveId(id);
  }, []);

  useEffect(() => {
    const remember = () => {
      const sel = window.getSelection();
      const node = editor.current?.node;
      if (sel.rangeCount && node?.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        editor.current.range = sel.getRangeAt(0).cloneRange();
      }
    };
    document.addEventListener("selectionchange", remember);
    return () => document.removeEventListener("selectionchange", remember);
  }, []);

  /* Возвращает курсор в текст, если он там был */
  const restoreEditor = () => {
    const e = editor.current;
    if (!e?.range || e.id !== active?.id || !e.node.isConnected) return null;
    e.node.focus({ preventScroll: true });
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(e.range);
    return e;
  };

  const handleFormat = (command) => {
    const e = restoreEditor();
    if (!e) { toast.info("Поставь курсор в текст или выдели слово"); return; }
    document.execCommand(command);
    patchPage(e.id, { content: e.node.innerHTML });
  };

  const handleStyle = (prop, value, wholePage) => {
    if (!active) { toast.info("Сначала открой запись"); return; }
    const e = wholePage ? null : restoreEditor();
    if (e) {
      applyInlineStyle(e.range, prop, value);
      patchPage(e.id, { content: e.node.innerHTML });
    } else if (prop === "backgroundColor") {
      toast.info("Выдели текст, который нужно отметить маркером");
    } else {
      const patch = { [prop === "color" ? "text_color" : "font"]: value };
      const node = editor.current?.id === active.id ? editor.current.node : null;
      if (wholePage && node?.isConnected) {
        clearInlineStyle(node, prop);
        patch.content = node.innerHTML;
      }
      patchPage(active.id, patch);
    }
  };

  /* ── Рисование ── */
  const setBrush = useCallback((patch) => setBrushState((prev) => ({ ...prev, ...patch })), []);
  const registerApi = useCallback((id, api) => {
    drawApis.current.set(id, api);
    return () => {
      drawApis.current.delete(id);
      setHistory((h) => (h.id === id ? { id: null, undo: 0, redo: 0 } : h));
    };
  }, []);
  const handleHistory = useCallback((id, undo, redo) => { setActiveId(id); setHistory({ id, undo, redo }); }, []);
  const undo = useCallback(() => drawApis.current.get(history.id)?.undo(), [history.id]);
  const redo = useCallback(() => drawApis.current.get(history.id)?.redo(), [history.id]);

  /* ── Клавиатура ── */
  useEffect(() => {
    const onKey = (e) => {
      if (contentsOpen || toDelete || !isOpen) return;
      if (mode === "draw" && (e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (e.target.closest?.("input, textarea, [contenteditable='true']")) return;
      if (e.key === "ArrowRight") flipTo(position + step);
      if (e.key === "ArrowLeft") flipTo(position - step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [contentsOpen, toDelete, isOpen, mode, undo, redo, flipTo, position, step]);

  /* ── Отрисовка сторон ── */
  const name = user?.username || "";
  const draw = mode === "draw" ? brush : null;

  const renderSlot = (index, readOnly) => {
    if (index === COVER) return <Cover name={name} count={pages.length} onOpen={readOnly ? undefined : openBook} />;
    const s = slots[index];
    if (!s) return null;
    if (s.type === "flyleaf") return <Flyleaf name={name} pages={pages} />;
    if (s.type === "add") return <AddSheet onAdd={readOnly ? undefined : () => addPage()} busy={adding} />;
    if (s.type === "end") return <div className="dj-sheet dj-flyleaf" />;
    return (
      <Sheet
        key={s.page.id} page={s.page} number={index} readOnly={readOnly} draw={readOnly ? null : draw}
        autoFocus={focusId === s.page.id}
        onPatch={patchPage} onActivate={handleActivate} onDelete={setToDelete} onContinue={continuePage}
        registerApi={registerApi} onHistory={handleHistory}
      />
    );
  };

  /* Что лежит на столе и что на переворачиваемом листе */
  const forward = flip && flip.to > flip.from;
  const low = flip ? Math.min(flip.from, flip.to) : position;
  const high = flip ? Math.max(flip.from, flip.to) : position;
  // Слева видна меньшая позиция, справа большая; лист между ними: лицо = правая сторона low, оборот = левая high
  const leftIndex = spread && low !== COVER ? low : null;
  const rightIndex = spread ? (high === COVER ? COVER : high + 1) : high;
  const frontIndex = low === COVER ? COVER : low + (spread ? 1 : 0);

  const lastShown = Math.min(position + step - 1, pages.length);
  const firstShown = Math.max(position, 1);
  const pagerText = !pages.length || firstShown > pages.length
    ? "Новый лист"
    : lastShown > firstShown ? `Страницы ${firstShown}–${lastShown} из ${pages.length}` : `Страница ${firstShown} из ${pages.length}`;

  return (
    <section className={`dj ${spread ? "is-spread" : "is-single"} ${isOpen ? "is-open" : "is-closed"}`} ref={boxRef}>
      <div className="dj-bar">
        {isOpen && (
          <DiaryToolbar
            mode={mode} setMode={setMode} brush={brush} setBrush={setBrush}
            font={active?.font} color={active?.text_color || TEXT_COLORS[0]}
            status={status} history={history}
            onFormat={handleFormat} onStyle={handleStyle}
            onUndo={undo} onRedo={redo}
            onClear={() => drawApis.current.get(history.id ?? active?.id)?.clear()}
            onToday={() => openDay(todayISO())} onContents={() => setContentsOpen(true)}
            onRetry={() => queue.flush()} onClose={() => flipTo(COVER)}
          />
        )}
      </div>

      {load === "error" ? (
        <div className="dj-error">
          <p>Не удалось загрузить дневник.</p>
          <button type="button" className="dj-primary" onClick={fetchPages}>Попробовать ещё раз</button>
        </div>
      ) : (
        <div
          className={`dj-stage ${load === "loading" ? "is-loading" : ""}`}
          style={{ width: PAGE_W * step * scale, height: PAGE_H * scale, "--flip": `${FLIP_MS}ms` }}
          aria-busy={load === "loading"}
        >
          <div className="dj-book" style={{ width: PAGE_W * step, height: PAGE_H, transform: `scale(${scale})` }}>
            <div className="dj-slide">
              {leftIndex !== null && (
                <div className="dj-half is-left" key="left"><div className="dj-board" />{renderSlot(leftIndex, !!flip)}</div>
              )}
              {!(low === COVER && !flip) && (
                <div className="dj-half is-right" key="right"><div className="dj-board" />{renderSlot(rightIndex, !!flip)}</div>
              )}
              {(flip || position === COVER) && (
                <div className={`dj-leaf ${low === COVER ? "is-cover" : ""} ${flip ? (forward ? "to-left" : "to-right") : ""}`} key="leaf">
                  <div className="dj-face is-front">{renderSlot(frontIndex, !!flip || load !== "ready")}</div>
                  {flip && (
                    <div className="dj-face is-back">
                      {low === COVER && <div className="dj-board" />}
                      {spread ? renderSlot(high, true) : <div className="dj-sheet" />}
                    </div>
                  )}
                </div>
              )}
              {isOpen && !flip && (
                <>
                  {canNext && <button type="button" className="dj-corner is-next" tabIndex={-1} aria-hidden="true" onClick={() => flipTo(position + step)} />}
                  <button type="button" className="dj-corner is-prev" tabIndex={-1} aria-hidden="true" onClick={() => flipTo(position - step)} />
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="dj-pager">
        {isOpen && (
          <>
            <button type="button" aria-label="Назад" disabled={!!flip} onClick={() => flipTo(position - step)}><IoChevronBack /></button>
            <span>{pagerText}</span>
            <button type="button" aria-label="Вперёд" disabled={!!flip || !canNext} onClick={() => flipTo(position + step)}><IoChevronForward /></button>
          </>
        )}
      </div>

      {contentsOpen && (
        <DiaryContents
          pages={pages} currentIds={visible.map((p) => p.id)}
          onOpenPage={(id) => { setContentsOpen(false); setFocusId(null); setTarget(id); }}
          onPickDay={openDay} onClose={() => setContentsOpen(false)}
        />
      )}

      {toDelete && createPortal(
        <div className="dj-overlay is-center" onClick={() => setToDelete(null)} onKeyDown={(e) => e.key === "Escape" && setToDelete(null)}>
          <div className="dj-confirm" role="alertdialog" aria-modal="true" aria-label="Удалить лист" onClick={(e) => e.stopPropagation()}>
            <h2>Удалить лист?</h2>
            <p>Запись «{toDelete.title || formatDay(entryDate(toDelete))}» удалится навсегда вместе с рисунком.</p>
            <div>
              <button type="button" autoFocus onClick={() => setToDelete(null)}>Оставить</button>
              <button type="button" className="dj-delete" onClick={confirmDelete}>Удалить</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
};

export default DiaryBook;

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IoEllipsisHorizontal, IoHappyOutline, IoTrashOutline, IoArrowForward } from "react-icons/io5";
import DrawLayer from "./DrawLayer";
import {
  MOODS, PAGE_H, PAPERS, entryDate, fontStack, formatDay, moodOf, promptFor, sanitizeHtml, toPlainText,
} from "./helpers";

/* Одна страница дневника. Во время перелистывания рендерится с readOnly. */
const Sheet = memo(({
  page, number, readOnly, autoFocus, draw,
  onPatch, onActivate, onDelete, onContinue, registerApi, onHistory,
}) => {
  const bodyRef = useRef(null);
  const contentRef = useRef(null);
  const [menu, setMenu] = useState(null); // "mood" | "page" | null
  const [isFull, setIsFull] = useState(false);
  const isEmpty = !toPlainText(page.content);
  const mood = moodOf(page.mood);
  const editable = !readOnly && !draw;

  // Текст ставится один раз: дальше им владеет сам редактор, иначе прыгал бы курсор
  useLayoutEffect(() => {
    bodyRef.current.innerHTML = sanitizeHtml(page.content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  useLayoutEffect(() => {
    setIsFull(contentRef.current.scrollHeight > PAGE_H + 4);
  }, [page.content, page.font]);

  useEffect(() => {
    if (autoFocus && editable) bodyRef.current.focus({ preventScroll: true });
  }, [autoFocus, editable]);

  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest(".dj-sheet-pop")) setMenu(null); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const handlePaste = (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
  };

  const date = entryDate(page);
  const activate = () => onActivate?.(page.id, bodyRef.current);

  return (
    <article className={`dj-sheet paper-${page.paper}`} aria-label={`Страница ${number}`}>
      <div className="dj-scroll">
        <div className="dj-content" ref={contentRef} style={{ fontFamily: fontStack(page.font), color: page.text_color }}>
          <header className="dj-head">
            <label className="dj-date">
              {formatDay(date)}
              {!readOnly && (
                <input
                  type="date" value={date} aria-label="Дата записи"
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  onChange={(e) => e.target.value && onPatch(page.id, { entry_date: e.target.value })}
                />
              )}
            </label>

            <div className="dj-head-actions">
              {(mood || !readOnly) && (
                <div className="dj-sheet-pop">
                  <button
                    type="button" className="dj-icon" disabled={readOnly} aria-expanded={menu === "mood"}
                    aria-label={mood ? `Настроение: ${mood.label}` : "Отметить настроение"}
                    title={mood ? mood.label : "Настроение"}
                    onClick={() => setMenu(menu === "mood" ? null : "mood")}
                  >
                    {mood ? <span className="dj-mood">{mood.emoji}</span> : <IoHappyOutline />}
                  </button>
                  {menu === "mood" && (
                    <div className="dj-pop dj-pop-row">
                      {MOODS.map((m) => (
                        <button
                          key={m.key} type="button" title={m.label} aria-label={m.label}
                          className={`dj-mood ${page.mood === m.key ? "is-on" : ""}`}
                          onClick={() => { onPatch(page.id, { mood: page.mood === m.key ? null : m.key }); setMenu(null); }}
                        >
                          {m.emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {!readOnly && (
                <div className="dj-sheet-pop">
                  <button
                    type="button" className="dj-icon" aria-label="Настройки листа" title="Настройки листа"
                    aria-expanded={menu === "page"} onClick={() => setMenu(menu === "page" ? null : "page")}
                  >
                    <IoEllipsisHorizontal />
                  </button>
                  {menu === "page" && (
                    <div className="dj-pop">
                      <p>Бумага</p>
                      <div className="dj-papers">
                        {PAPERS.map((p) => (
                          <button
                            key={p.key} type="button" className={page.paper === p.key ? "is-on" : ""}
                            onClick={() => onPatch(page.id, { paper: p.key })}
                          >
                            <i className={`paper-${p.key}`} />{p.label}
                          </button>
                        ))}
                      </div>
                      <button type="button" className="dj-danger" onClick={() => { setMenu(null); onDelete(page); }}>
                        <IoTrashOutline /> Удалить лист
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </header>

          <input
            className="dj-title" value={page.title || ""} maxLength={120} readOnly={!editable}
            placeholder={readOnly ? "" : "Заголовок"} aria-label="Заголовок"
            tabIndex={readOnly ? -1 : 0}
            onChange={(e) => onPatch(page.id, { title: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); bodyRef.current.focus(); } }}
          />

          <div className="dj-text">
            {isEmpty && !readOnly && <div className="dj-placeholder" aria-hidden="true">{promptFor(page)}</div>}
            <div
              ref={bodyRef} className="dj-body" role="textbox" aria-multiline="true" aria-label="Текст записи"
              contentEditable={editable} suppressContentEditableWarning spellCheck
              onFocus={activate} onPaste={handlePaste}
              onInput={() => onPatch(page.id, { content: bodyRef.current.innerHTML })}
            />
          </div>

          {draw
            ? (
              <DrawLayer
                pageId={page.id} drawing={page.drawing_data} {...draw}
                onSave={onPatch} registerApi={registerApi} onHistory={onHistory}
              />
            )
            : page.drawing_data && <img className="dj-drawing" src={page.drawing_data} alt="" decoding="sync" />}
        </div>
      </div>

      <footer className="dj-foot">
        {isFull && !readOnly
          ? (
            <button type="button" className="dj-continue" onClick={() => onContinue(page)}>
              Лист заполнен, продолжить на новом <IoArrowForward />
            </button>
          )
          : number}
      </footer>
    </article>
  );
});

export default Sheet;

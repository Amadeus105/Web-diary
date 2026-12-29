import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IoChevronBack, IoChevronForward, IoClose, IoDownloadOutline, IoSearch } from "react-icons/io5";
import { entryDate, formatDay, fromISO, moodOf, toISO, toPlainText, todayISO } from "./helpers";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const Calendar = ({ days, onPick }) => {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = todayISO();
  const offset = (month.getDay() + 6) % 7; // неделя с понедельника
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="dj-calendar">
      <div className="dj-cal-head">
        <button type="button" className="dj-tool" aria-label="Предыдущий месяц" onClick={() => shift(-1)}><IoChevronBack /></button>
        <strong>{month.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}</strong>
        <button type="button" className="dj-tool" aria-label="Следующий месяц" onClick={() => shift(1)}><IoChevronForward /></button>
      </div>
      <div className="dj-cal-grid">
        {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
        {Array.from({ length: offset }, (_, i) => <i key={`gap${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const iso = toISO(new Date(month.getFullYear(), month.getMonth(), i + 1));
          const has = days.has(iso);
          return (
            <button key={iso} type="button" disabled={!has && iso > today}
              className={`${has ? "has" : ""} ${iso === today ? "today" : ""}`}
              title={has ? "Открыть запись" : "Начать запись за этот день"}
              aria-label={`${formatDay(iso)}, ${has ? "есть запись" : "нет записи"}`}
              onClick={() => onPick(iso)}>
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const downloadText = (pages) => {
  const text = pages.map((p) => [
    formatDay(entryDate(p)) + (p.mood ? `, ${moodOf(p.mood)?.label.toLowerCase()}` : ""),
    p.title, toPlainText(p.content),
  ].filter(Boolean).join("\n")).join("\n\n———\n\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "diary.txt";
  a.click();
  URL.revokeObjectURL(url);
};

const DiaryContents = ({ pages, currentIds, onOpenPage, onPickDay, onClose }) => {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const entries = useMemo(() => pages.map((page, i) => ({
    page, number: i + 1, date: entryDate(page), text: toPlainText(page.content),
  })), [pages]);
  const days = useMemo(() => new Set(entries.map((e) => e.date)), [entries]);

  const q = query.trim().toLowerCase();
  const found = entries
    .filter((e) => !q || `${e.page.title || ""} ${e.text} ${formatDay(e.date)}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);

  let lastMonth = null;
  return createPortal(
    <div className="dj-overlay" onClick={onClose}>
      <aside className="dj-drawer" role="dialog" aria-modal="true" aria-label="Оглавление дневника" onClick={(e) => e.stopPropagation()}>
        <div className="dj-drawer-head">
          <h2>Оглавление</h2>
          <button type="button" className="dj-tool" title="Скачать все записи текстом" aria-label="Скачать все записи текстом"
            disabled={!pages.length} onClick={() => downloadText(pages)}><IoDownloadOutline /></button>
          <button type="button" className="dj-tool" aria-label="Закрыть оглавление" onClick={onClose}><IoClose /></button>
        </div>

        <Calendar days={days} onPick={onPickDay} />

        <label className="dj-search">
          <IoSearch />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти в записях" aria-label="Найти в записях" />
        </label>

        <div className="dj-entries">
          {!found.length && <p className="dj-none">{q ? "Ничего не нашлось" : "Записей пока нет"}</p>}
          {found.map(({ page, number, date, text }) => {
            const month = fromISO(date).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
            const heading = month !== lastMonth;
            lastMonth = month;
            return (
              <div key={page.id}>
                {heading && <h3>{month}</h3>}
                <button type="button" className={`dj-entry ${currentIds.includes(page.id) ? "is-on" : ""}`} onClick={() => onOpenPage(page.id)}>
                  <span className="dj-entry-day">{fromISO(date).getDate()}</span>
                  <span className="dj-entry-main">
                    <strong>{page.title || text.split("\n")[0] || (page.drawing_data ? "Рисунок" : "Пустой лист")}</strong>
                    {page.title && text && <span>{text.replace(/\n+/g, " ")}</span>}
                  </span>
                  <span className="dj-entry-meta">{moodOf(page.mood)?.emoji}<small>стр. {number}</small></span>
                </button>
              </div>
            );
          })}
        </div>
      </aside>
    </div>,
    document.body
  );
};

export default DiaryContents;

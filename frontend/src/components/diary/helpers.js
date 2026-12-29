export const PAGE_W = 640;
export const PAGE_H = 880;

/* Все шрифты умеют кириллицу; Caveat, Pangolin и Shantell Sans знают и казахские буквы */
export const FONTS = ["Caveat", "Bad Script", "Marck Script", "Neucha", "Pangolin", "Shantell Sans"];
/* Запасной Caveat нужен старым записям со шрифтами без кириллицы */
export const fontStack = (name) => `"${name || "Caveat"}", "Caveat", cursive`;

export const TEXT_COLORS = ["#2a2a3a", "#1d3f8f", "#6b2fa8", "#a3224a", "#1f6b4a", "#9a4d12"];
export const HIGHLIGHTS = ["#fff0a3", "#cdeccf", "#ffd6e0", "#d3e4ff"];
export const BRUSH_COLORS = ["#2a2a3a", "#1d4ed8", "#7c3aed", "#dc2626", "#0f9d6b", "#f59e0b"];

export const MOODS = [
  { key: "great", emoji: "😄", label: "Отлично" },
  { key: "good", emoji: "🙂", label: "Хорошо" },
  { key: "calm", emoji: "😌", label: "Спокойно" },
  { key: "tired", emoji: "😴", label: "Устал(а)" },
  { key: "sad", emoji: "😔", label: "Грустно" },
  { key: "angry", emoji: "😤", label: "Злюсь" },
];
export const moodOf = (key) => MOODS.find((m) => m.key === key);

export const PAPERS = [
  { key: "lined", label: "Линейка" },
  { key: "grid", label: "Клетка" },
  { key: "dots", label: "Точки" },
  { key: "blank", label: "Чистый" },
];

const PROMPTS = [
  "Что сегодня запомнилось?",
  "О чём думаешь прямо сейчас?",
  "За что ты благодарен этому дню?",
  "Что сегодня удалось?",
  "Что хочется рассказать себе через год?",
];
export const promptFor = (page) => PROMPTS[page.id % PROMPTS.length];

/* ── Даты ── */
export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromISO = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(new Date());
/* У старых страниц даты записи нет, берём день создания */
export const entryDate = (page) => page.entry_date || toISO(new Date(page.created_at));

export const formatDay = (iso) => {
  const date = fromISO(iso);
  const options = { day: "numeric", month: "long", weekday: "long" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return date.toLocaleDateString("ru-RU", options);
};

export const plural = (n, one, few, many) => {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return one;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

/* Сколько дней подряд есть записи (сегодня ещё можно успеть) */
export const streak = (pages, today = todayISO()) => {
  const days = new Set(pages.map(entryDate));
  const day = fromISO(today);
  if (!days.has(today)) day.setDate(day.getDate() - 1);
  let count = 0;
  while (days.has(toISO(day))) {
    count += 1;
    day.setDate(day.getDate() - 1);
  }
  return count;
};

/* ── Текст страницы ── */
const TAGS = new Set(["B", "STRONG", "I", "EM", "U", "S", "STRIKE", "SPAN", "FONT", "MARK", "DIV", "P", "BR", "UL", "OL", "LI"]);
const STYLES = ["font-family", "color", "background-color", "font-weight", "font-style", "text-decoration-line"];

/* Оставляет только оформление, которое умеет сам дневник: без скриптов, ссылок и картинок */
export const sanitizeHtml = (html) => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const clean = (parent) => {
    [...parent.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) return;
      if (node.nodeType !== Node.ELEMENT_NODE || ["SCRIPT", "STYLE"].includes(node.tagName)) {
        node.remove();
        return;
      }
      clean(node);
      if (!TAGS.has(node.tagName)) {
        node.replaceWith(...node.childNodes);
        return;
      }
      const kept = STYLES.map((p) => [p, node.style.getPropertyValue(p)]).filter(([, v]) => v && !/url\(/i.test(v));
      [...node.attributes].forEach((a) => node.removeAttribute(a.name));
      kept.forEach(([p, v]) => node.style.setProperty(p, v));
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
};

export const toPlainText = (html) => {
  if (!html) return "";
  const spaced = html.replace(/<br\s*\/?>/gi, "\n").replace(/<(div|p|li)\b/gi, "\n<$1");
  return new DOMParser().parseFromString(spaced, "text/html").body.textContent.replace(/\u200b/g, "").trim();
};

/* ── Разворот ── */
export const buildSlots = (pages, spread) => {
  const slots = [{ type: "flyleaf" }, ...pages.map((page) => ({ type: "page", page })), { type: "add" }];
  if (spread && slots.length % 2) slots.push({ type: "end" });
  return slots;
};

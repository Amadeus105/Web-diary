import "./spine-search.css";

const COUNT = 64;
/** Псевдослучайное число 0..1, одинаковое при каждой отрисовке. */
const rnd = (i, salt) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };

const SPINES = Array.from({ length: COUNT }, (_, i) => ({
  "--i": i,
  "--w": `${15 + Math.round(rnd(i, 1) * 19)}px`,
  "--h": `${66 + Math.round(rnd(i, 2) * 34)}%`,
  "--tone": `${Math.round(rnd(i, 3) * 46)}%`,
  "--band": `${14 + Math.round(rnd(i, 4) * 50)}%`,
}));

/**
 * Ряд корешков на полке. Пока идёт поиск, по нему бежит волна: корешки по очереди
 * выдвигаются, будто их перебирают пальцем.
 */
const SpineSearch = ({ active, color, children }) => (
  <div className={`spine-search ${active ? "is-active" : ""}`} style={{ "--c": color }}>
    <div className="spine-row" aria-hidden="true">
      {SPINES.map((style, i) => <i key={i} style={style} className={i % 5 === 2 ? "is-leaning" : undefined} />)}
    </div>
    <div className="spine-text" role="status">{children}</div>
  </div>
);

export default SpineSearch;

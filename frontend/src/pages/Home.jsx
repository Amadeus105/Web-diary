import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  PiArrowRightBold, PiBooksFill, PiChartBarFill, PiCheckCircleFill, PiLightningFill, PiMagnifyingGlassBold,
  PiNotebookFill, PiPlusBold, PiSparkleFill, PiStarFill,
} from "react-icons/pi";
import { getItems, getSongs } from "../services/api";
import { readCache, writeCache } from "../services/cache";
import { thumb, thumbFallback } from "../services/thumb";
import FuzzyText from "../components/FuzzyText";
import ItemDetails from "../components/library/ItemDetails";
import ItemForm from "../components/library/ItemForm";
import { TYPES, TYPE_KEYS, formatDate, isWishlist, typeOf } from "../components/library/mediaTypes";
import MusicCorner from "../components/home/MusicCorner";
import WhatsNew from "../components/home/WhatsNew";
import "./home.css";

const TITLE_COLORS = {
  "light":       ["#7c3aed", "#ec4899", "#f59e0b"],
  "dark":        ["#e2e8f0", "#94a3b8", "#e2e8f0"],
  "dark-purple": ["#c4b5fd", "#f0abfc", "#fbbf24"],
  "dark-navy":   ["#60a5fa", "#818cf8", "#38bdf8"],
  "dark-forest": ["#6ee7b7", "#34d399", "#86efac"],
};
const WATCHED = ["movie", "cartoon", "anime"];
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const useTheme = () => {
  const read = () => document.documentElement.getAttribute("data-theme") || "light";
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return theme;
};

/** Число, которое быстро досчитывает от нуля до значения. */
const CountUp = ({ value }) => {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (value == null) return undefined;
    if (reducedMotion()) { setShown(value); return undefined; }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 800));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <b>{value == null ? "–" : shown}</b>;
};

const Stat = ({ Icon, value, label, color, to, n }) => (
  <Link to={to} className="stat" style={{ "--c": color, "--n": n }}>
    <span className="stat-icon"><Icon aria-hidden="true" /></span>
    <span><CountUp value={value} /><span>{label}</span></span>
  </Link>
);

const followPointer = (e) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
};

const Poster = ({ item, onOpen }) => {
  const [broken, setBroken] = useState(false);
  const { color, Icon } = typeOf(item.type);
  return (
    <li style={{ "--c": color }}>
      <button type="button" className="poster" onClick={() => onOpen(item)} onPointerMove={followPointer}>
        {item.cover_url && !broken
          ? <img src={thumb(item.cover_url)} alt="" loading="lazy" decoding="async" onError={thumbFallback(item.cover_url, () => setBroken(true))} />
          : <span className="poster-empty"><Icon aria-hidden="true" /></span>}
        <span className="poster-text">
          <strong>{item.name}</strong>
          <span>
            {item.rating != null && <b><PiStarFill aria-label="Rating" />{item.rating}</b>}
            {formatDate(item.finished_date)}
          </span>
        </span>
      </button>
    </li>
  );
};

/** Панель с постерами. Свободное место занимает плитка «добавить». */
const PosterPanel = ({ title, type, items, slots = 6, cols = 3, failed, onRetry, onOpen, onAdd, n }) => {
  const { Icon, color } = TYPES[type];
  return (
    <section className="home-panel" style={{ "--c": color, "--n": n }}>
      <div className="panel-head">
        <h2><Icon aria-hidden="true" /> {title}</h2>
        {items?.length > 0 && <Link to={type === "movie" ? "/completed" : `/completed?type=${type}`}>All <PiArrowRightBold /></Link>}
      </div>
      {failed ? (
        <p className="home-quiet">This list didn't load. <button type="button" className="home-retry" onClick={onRetry}>Try again</button></p>
      ) : (
        <ul className="posters" style={{ "--cols": cols }}>
          {items
            ? items.slice(0, slots).map((item) => <Poster key={item.id} item={item} onOpen={onOpen} />)
            : Array.from({ length: slots }, (_, i) => <li key={i}><span className="poster-ghost" /></li>)}
          {items && items.length < slots && (
            <li>
              <button type="button" className="poster-add" onClick={() => onAdd(type)}>
                <PiPlusBold aria-hidden="true" /> {items.length ? "Add" : `Add your first ${TYPES[type].one.toLowerCase()}`}
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
};

const LINKS = [
  ["/diary", "My diary", PiNotebookFill],
  ["/completed", "My library", PiBooksFill],
  ["/catalog", "Catalog", PiMagnifyingGlassBold],
  ["/suggestions", "Ask AI", PiSparkleFill],
];

const Home = () => {
  const theme = useTheme();
  const [items, setItems]   = useState(() => readCache("items")?.filter((i) => !isWishlist(i)) ?? null);
  const [songs, setSongs]   = useState(() => readCache("top100") ?? []);
  const [failed, setFailed] = useState(false);
  const [openItem, setOpenItem] = useState(null);
  const [adding, setAdding]     = useState(null);   // тип новой записи

  const loadItems = useCallback(async () => {
    try {
      setFailed(false);
      const all = await getItems();
      writeCache("items", all);
      setItems(all.filter((i) => !isWishlist(i)));
    } catch { setFailed(true); }
  }, []);

  useEffect(() => {
    loadItems();
    getSongs("top100").then((list) => { writeCache("top100", list); setSongs(list); }).catch(() => {});
  }, [loadItems]);

  const of = (...types) => items?.filter((i) => types.includes(i.type));
  const games = of("game"), books = of("book"), watched = of(...WATCHED);

  const categories = useMemo(() => {
    const rows = TYPE_KEYS.map((type) => {
      const list = (items ?? []).filter((i) => i.type === type);
      const rated = list.filter((i) => i.rating != null);
      return {
        type, count: list.length,
        avg: rated.length ? (rated.reduce((sum, i) => sum + i.rating, 0) / rated.length).toFixed(1).replace(".0", "") : null,
      };
    }).filter((row) => row.count > 0).sort((a, b) => b.count - a.count);
    return rows.map((row) => ({ ...row, part: `${(row.count / rows[0].count) * 100}%` }));
  }, [items]);

  const panel = { failed: failed && !items, onRetry: loadItems, onOpen: setOpenItem, onAdd: setAdding };

  return (
    <div className="home">
      <header className="home-title">
        <h1 aria-label="Web Diary">
          <FuzzyText
            fontSize="clamp(36px, 7vw, 84px)" fontWeight={700} fontFamily="Unbounded" gradient={TITLE_COLORS[theme] ?? TITLE_COLORS.light}
            baseIntensity={0} hoverIntensity={0.7} fuzzRange={16} transitionDuration={220}
            glitchMode={!reducedMotion()} glitchInterval={4500} glitchDuration={260}
          >
            Web Diary
          </FuzzyText>
        </h1>
        <p>Everything you've played, read and watched, in one place</p>
      </header>

      <div className="stats">
        <Stat n={0} Icon={PiCheckCircleFill} value={items?.length} label="Total completed" color="#4a6fd0" to="/completed" />
        <Stat n={1} Icon={TYPES.game.Icon} value={games?.length} label="Games" color={TYPES.game.color} to="/completed?type=game" />
        <Stat n={2} Icon={TYPES.book.Icon} value={books?.length} label="Books" color={TYPES.book.color} to="/completed?type=book" />
        <Stat n={3} Icon={TYPES.movie.Icon} value={watched?.length} label="Movies and anime" color={TYPES.movie.color} to="/completed" />
      </div>

      <div className="home-main">
        <PosterPanel n={2} title="Completed games" type="game" items={games} {...panel} />
        <div className="home-side">
          <MusicCorner top100={songs} />
          <section className="home-panel" style={{ "--c": "#6f45b8", "--n": 4 }}>
            <h2><PiLightningFill aria-hidden="true" /> Quick links</h2>
            <ul className="links">
              {LINKS.map(([to, label, Icon]) => <li key={to}><Link to={to}><Icon aria-hidden="true" /> {label}</Link></li>)}
            </ul>
          </section>
        </div>
        <PosterPanel n={4} title="Completed books" type="book" items={books} {...panel} />
      </div>

      <PosterPanel n={5} title="Movies, cartoons and anime" type="movie" items={watched} cols={6} {...panel} />

      <div className="home-pair">
        <WhatsNew />
        <section className="home-panel" style={{ "--c": "#4a6fd0" }}>
          <h2><PiChartBarFill aria-hidden="true" /> By category</h2>
          {categories.length ? (
            <ul className="cats">
              {categories.map(({ type, count, avg, part }) => (
                <li key={type} style={{ "--c": TYPES[type].color, "--part": part }}>
                  <span><strong>{TYPES[type].many}</strong><em>{count}{avg && <><PiStarFill aria-label="Average rating" />{avg}</>}</em></span>
                  <i aria-hidden="true" />
                </li>
              ))}
            </ul>
          ) : <p className="home-quiet">Finish something and it will show up here.</p>}
        </section>
      </div>

      {openItem && <ItemDetails key={openItem.id} item={openItem} onChanged={loadItems} onClose={() => setOpenItem(null)} />}
      {adding && <ItemForm preset={{ type: adding }} onClose={() => setAdding(null)} onSaved={() => { setAdding(null); loadItems(); }} />}
    </div>
  );
};

export default Home;

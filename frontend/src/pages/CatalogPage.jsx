import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PiMagnifyingGlassBold } from "react-icons/pi";
import Cover from "../components/library/Cover";
import ItemForm from "../components/library/ItemForm";
import SpineSearch from "../components/library/SpineSearch";
import { TYPES, TYPE_KEYS } from "../components/library/mediaTypes";
import { toast } from "../components/Toast";
import { searchAnime, searchBooks, searchCartoons, searchGames, searchMovies } from "../services/api";
import "./catalog.css";

const SEARCH = { game: searchGames, book: searchBooks, movie: searchMovies, cartoon: searchCartoons, anime: searchAnime };
const HINTS = {
  game: "Hollow Knight", book: "Dune, or its author", movie: "Interstellar", cartoon: "Gravity Falls", anime: "Attack on Titan",
};
const plain = (html) => new DOMParser().parseFromString(html ?? "", "text/html").body.textContent.trim();

const CatalogPage = () => {
  const [params, setParams] = useSearchParams();
  const type = TYPES[params.get("type")] ? params.get("type") : "game";
  const [query, setQuery]   = useState("");
  // status: idle | loading | done | failed; asked — что именно ищем или нашли
  const [search, setSearch] = useState({ status: "idle", asked: "", results: [] });
  const [slow, setSlow]     = useState(false);
  const [adding, setAdding] = useState(null);
  const [added, setAdded]   = useState({});
  const latest = useRef(0);
  const { many, color } = TYPES[type];
  const kind = many.toLowerCase();

  const run = useCallback(async (kindKey, text) => {
    const asked = text.trim();
    if (!asked) return;
    const id = ++latest.current;
    setSlow(false);
    setSearch({ status: "loading", asked, results: [] });
    try {
      const results = await SEARCH[kindKey](asked);
      if (id === latest.current) setSearch({ status: "done", asked, results });
    } catch {
      if (id === latest.current) setSearch({ status: "failed", asked, results: [] });
    }
  }, []);

  useEffect(() => {
    if (search.status !== "loading") return undefined;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => () => { latest.current = -1; }, []);

  const chooseType = (key) => {
    if (key === type) return;
    setParams({ type: key }, { replace: true });
    if (query.trim()) run(key, query);
    else { latest.current++; setSearch({ status: "idle", asked: "", results: [] }); }
  };

  const { status, asked, results } = search;
  return (
    <div className="catalog">
      <h1>Catalog</h1>
      <form className="catalog-search" role="search" onSubmit={(e) => { e.preventDefault(); run(type, query); }}>
        <PiMagnifyingGlassBold aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={HINTS[type]} aria-label={`Search ${kind}`} autoFocus />
        <button type="submit" className="ui-btn is-primary" disabled={!query.trim() || status === "loading"}>Search</button>
      </form>
      <div className="ui-choice catalog-types" role="group" aria-label="Where to search">
        {TYPE_KEYS.map((key) => {
          const { many: label, Icon } = TYPES[key];
          return <button key={key} type="button" className="ui-chip" aria-pressed={type === key} onClick={() => chooseType(key)}><Icon /> {label}</button>;
        })}
      </div>

      {results.length > 0 ? (
        <>
          <p className="catalog-count" role="status">{results.length} found for “{asked}”. Click a cover to add it.</p>
          <ul className="shelf">
            {results.map((r, i) => (
              <li key={r.id} className="shelf-cell" style={{ "--i": Math.min(i, 14) }}>
                <button type="button" className="shelf-item" onClick={() => setAdding(r)} aria-label={`Add ${r.title}`}>
                  <Cover item={{ name: r.title, type: r.type, cover_url: r.cover }} />
                </button>
                <div className="shelf-label">
                  <strong title={r.title}>{r.title}</strong>
                  <span>{added[r.id] ? <b>{added[r.id]}</b> : [r.authors?.[0], r.year].filter(Boolean).join(", ") || "Year unknown"}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <SpineSearch active={status === "loading"} color={color}>
          {status === "idle" && <>Type a title and I'll go through the {kind}.</>}
          {status === "loading" && <>{slow ? "Still looking for" : "Looking for"} <strong>“{asked}”</strong> among the {kind}{slow && ", this shelf is a long one"}</>}
          {status === "done" && (
            <div className="catalog-none">
              <p>No {kind} called <strong>“{asked}”</strong>. Try the original title, or put it on the shelf yourself.</p>
              <button type="button" className="ui-btn" onClick={() => setAdding({ title: asked, type })}>Add “{asked}” by hand</button>
            </div>
          )}
          {status === "failed" && (
            <div className="catalog-none">
              <p>The {kind} catalog didn't answer. It's a separate service and it can be down for a while.</p>
              <button type="button" className="ui-btn is-primary" onClick={() => run(type, asked)}>Try again</button>
              <button type="button" className="ui-btn" onClick={() => setAdding({ title: asked, type })}>Add by hand</button>
            </div>
          )}
        </SpineSearch>
      )}

      {adding && (
        <ItemForm
          preset={{ name: adding.title, type: adding.type, cover_url: adding.cover ?? "", about: plain(adding.description) }}
          onClose={() => setAdding(null)}
          onSaved={(saved) => {
            const place = saved.status === "wishlist" ? "On your wishlist" : "In your library";
            if (adding.id) setAdded((a) => ({ ...a, [adding.id]: place }));
            toast.success(`${saved.name}: ${place.toLowerCase()}`);
            setAdding(null);
          }}
        />
      )}
    </div>
  );
};

export default CatalogPage;

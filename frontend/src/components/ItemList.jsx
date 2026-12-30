import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PiExportBold, PiMagnifyingGlassBold, PiPlusBold } from "react-icons/pi";
import { exportItems, getItems } from "../services/api";
import { readCache, writeCache } from "../services/cache";
import ItemDetails from "./library/ItemDetails";
import ItemForm from "./library/ItemForm";
import Shelf, { ShelfSkeleton } from "./library/Shelf";
import { TYPES, TYPE_KEYS, isWishlist } from "./library/mediaTypes";
import "../pages/library-page.css";

const SORTS = {
  new:    { label: "Newest first",   by: (a, b) => b.id - a.id },
  rating: { label: "Best rated",     by: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.id - a.id },
  date:   { label: "Finished lately", by: (a, b) => (b.finished_date ?? "").localeCompare(a.finished_date ?? "") || b.id - a.id },
  name:   { label: "By title",       by: (a, b) => a.name.localeCompare(b.name) },
};

const ItemList = () => {
  const [items, setItems]   = useState(() => readCache("items"));
  const [failed, setFailed] = useState(false);
  const [tab, setTab]       = useState("completed");
  const [params] = useSearchParams();   // /completed?type=game открывает сразу нужный раздел
  const [type, setType]     = useState(TYPES[params.get("type")] ? params.get("type") : "all");
  const [query, setQuery]   = useState("");
  const [sort, setSort]     = useState("new");
  const [openItem, setOpenItem] = useState(null);
  const [adding, setAdding]     = useState(false);

  const load = useCallback(async () => {
    try {
      const all = await getItems();
      writeCache("items", all);
      setItems(all);
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const inTab = useMemo(
    () => (items ?? []).filter((i) => isWishlist(i) === (tab === "wishlist")),
    [items, tab],
  );
  const wishCount = (items ?? []).filter(isWishlist).length;
  const doneCount = (items ?? []).length - wishCount;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inTab
      .filter((i) => (type === "all" || i.type === type) && (!q || i.name.toLowerCase().includes(q) || i.notes?.toLowerCase().includes(q)))
      .sort(SORTS[sort].by);
  }, [inTab, type, query, sort]);

  // Отбор по типу, которого в этой вкладке нет, показал бы пустоту
  const switchTab = (next) => { setTab(next); setType("all"); };

  let body;
  if (items === null) {
    body = failed
      ? <div className="lib-empty"><p>The library didn't load.</p><button type="button" className="ui-btn" onClick={load}>Try again</button></div>
      : <ShelfSkeleton count={6} />;
  } else if (!visible.length && inTab.length) {
    body = (
      <div className="lib-empty">
        <p>Nothing here matches{query.trim() ? ` “${query.trim()}”` : " this filter"}.</p>
        <button type="button" className="ui-btn" onClick={() => { setQuery(""); setType("all"); }}>Show everything</button>
      </div>
    );
  } else {
    body = (
      <>
        {!inTab.length && (
          <p className="lib-hint">
            {tab === "wishlist"
              ? "The shelf for later is empty. Put something here so you don't forget it."
              : <>Your shelf is empty. Add the first thing you finished, or find it in the <Link to="/catalog">catalog</Link>.</>}
          </p>
        )}
        <Shelf key={`${tab}-${type}-${sort}`} items={visible} onOpen={setOpenItem} onAdd={query ? undefined : () => setAdding(true)} />
      </>
    );
  }

  return (
    <div className="lib">
      <header className="lib-head">
        <h1>My Library</h1>
        <div className="lib-head-actions">
          <button type="button" className="ui-btn" onClick={() => exportItems().catch(() => {})} disabled={!items?.length}>
            <PiExportBold /> Export CSV
          </button>
          <button type="button" className="ui-btn is-primary" onClick={() => setAdding(true)}><PiPlusBold /> Add entry</button>
        </div>
        <div className="lib-tabs" role="tablist" aria-label="Library section">
          {[["completed", "Completed", doneCount], ["wishlist", "Wishlist", wishCount]].map(([key, label, n]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => switchTab(key)}>
              {label} <span>{n}</span>
            </button>
          ))}
        </div>
      </header>

      {inTab.length > 0 && (
        <div className="lib-tools">
          <div className="ui-choice" role="group" aria-label="Type">
            <button type="button" className="ui-chip" aria-pressed={type === "all"} onClick={() => setType("all")}>All</button>
            {TYPE_KEYS.map((key) => {
              const n = inTab.filter((i) => i.type === key).length;
              const { many, Icon } = TYPES[key];
              return n > 0 && (
                <button key={key} type="button" className="ui-chip" aria-pressed={type === key} onClick={() => setType(key)}>
                  <Icon /> {many} <em>{n}</em>
                </button>
              );
            })}
          </div>
          <label className="lib-search">
            <PiMagnifyingGlassBold aria-hidden="true" />
            <input className="ui-input" type="search" value={query} aria-label="Search the library"
              placeholder="Title or note" onChange={(e) => setQuery(e.target.value)} />
          </label>
          <select className="ui-input lib-sort" value={sort} aria-label="Sort" onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      )}

      {body}

      {openItem && <ItemDetails key={openItem.id} item={openItem} onChanged={load} onClose={() => setOpenItem(null)} />}
      {adding && (
        <ItemForm defaultStatus={tab} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />
      )}
    </div>
  );
};

export default ItemList;

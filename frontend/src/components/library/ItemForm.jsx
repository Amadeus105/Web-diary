import { useState } from "react";
import { Link } from "react-router-dom";
import { PiBookmarkSimpleBold, PiCheckBold } from "react-icons/pi";
import Modal from "../ui/Modal";
import Cover from "./Cover";
import { TYPES, TYPE_KEYS } from "./mediaTypes";
import { createItem, updateItem } from "../../services/api";

/** Одна форма и для новой записи, и для правки. preset — данные из каталога для новой записи. */
const ItemForm = ({ item, preset, defaultStatus = "completed", onSaved, onClose }) => {
  const [form, setForm] = useState({
    name: item?.name ?? preset?.name ?? "",
    type: item?.type ?? preset?.type ?? "game",
    status: item?.status ?? defaultStatus,
    rating: item?.rating ?? null,
    finished_date: item?.finished_date ?? "",
    cover_url: item?.cover_url ?? preset?.cover_url ?? "",
    notes: item?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const done = form.status !== "wishlist";

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      name: form.name.trim(),
      rating: done ? form.rating : null,
      finished_date: (done && form.finished_date) || null,
      cover_url: form.cover_url.trim() || null,
      notes: form.notes.trim() || null,
    };
    try {
      await (item ? updateItem(item.id, payload) : createItem(payload));
      onSaved(payload);
    } catch {
      setError("Not saved. Check the connection and try again.");
      setSaving(false);
    }
  };

  return (
    <Modal label={item ? "Edit entry" : "New entry"} onClose={onClose}>
      <h2>{item ? "Edit entry" : "New entry"}</h2>
      <form className="item-form" onSubmit={submit}>
        <div className="item-form-top">
          <Cover item={{ ...form, name: form.name || "Title" }} />
          <div className="item-form-main">
            <label className="ui-field">
              <span>Title</span>
              <input className="ui-input" value={form.name} required autoFocus
                onChange={(e) => set({ name: e.target.value })} placeholder="The Witcher 3" />
            </label>
            <div>
              <span className="ui-legend" id="item-status">Status</span>
              <div className="ui-choice" role="group" aria-labelledby="item-status">
                <button type="button" className="ui-chip" aria-pressed={done} onClick={() => set({ status: "completed" })}>
                  <PiCheckBold /> Completed
                </button>
                <button type="button" className="ui-chip" aria-pressed={!done} onClick={() => set({ status: "wishlist" })}>
                  <PiBookmarkSimpleBold /> Wishlist
                </button>
              </div>
            </div>
          </div>
        </div>

        {preset?.about && <p className="item-form-about">{preset.about}</p>}

        <div>
          <span className="ui-legend" id="item-type">Type</span>
          <div className="ui-choice" role="group" aria-labelledby="item-type">
            {TYPE_KEYS.map((key) => {
              const { one, Icon } = TYPES[key];
              return (
                <button key={key} type="button" className="ui-chip" aria-pressed={form.type === key} onClick={() => set({ type: key })}>
                  <Icon /> {one}
                </button>
              );
            })}
          </div>
        </div>

        {done && (
          <div className="item-form-row">
            <div>
              <span className="ui-legend" id="item-rating">
                Rating{form.rating ? `: ${form.rating} out of 10` : ""}
              </span>
              <div className="rate" role="group" aria-labelledby="item-rating">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" className={n <= (form.rating ?? 0) ? "is-on" : ""}
                    aria-label={`${n} out of 10`} aria-pressed={form.rating === n}
                    onClick={() => set({ rating: form.rating === n ? null : n })}>{n}</button>
                ))}
              </div>
            </div>
            <label className="ui-field">
              <span>Finished on</span>
              <input className="ui-input" type="date" value={form.finished_date}
                onChange={(e) => set({ finished_date: e.target.value })} />
            </label>
          </div>
        )}

        <label className="ui-field">
          <span>Cover link</span>
          <input className="ui-input" value={form.cover_url} placeholder="https://"
            onChange={(e) => set({ cover_url: e.target.value })} />
        </label>
        {!item && !preset?.name && !form.cover_url && (
          <p className="item-form-tip">
            Entries added from the <Link to="/catalog" onClick={onClose}>catalog</Link> get their cover by themselves.
          </p>
        )}
        <label className="ui-field">
          <span>Notes</span>
          <textarea className="ui-input" value={form.notes} onChange={(e) => set({ notes: e.target.value })}
            placeholder={done ? "What stayed with you?" : "Why do you want to get to it?"} />
        </label>

        {error && <p className="ui-error" role="alert">{error}</p>}
        <div className="item-form-actions">
          <button type="submit" className="ui-btn is-primary" disabled={saving || !form.name.trim()}>
            {saving ? "Saving" : item ? "Save changes" : done ? "Add to library" : "Add to wishlist"}
          </button>
          <button type="button" className="ui-btn" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
};

export default ItemForm;

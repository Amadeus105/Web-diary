import { useState } from "react";
import { PiCheckBold, PiEyeBold, PiEyeSlashBold, PiPencilSimpleBold, PiTrashBold } from "react-icons/pi";
import Modal from "../ui/Modal";
import Cover from "./Cover";
import ItemForm from "./ItemForm";
import { formatDate, isWishlist, typeOf } from "./mediaTypes";
import { deleteItem, markItemComplete, toggleItemHidden } from "../../services/api";

/** Карточка записи. onChanged вызывается после любого изменения, список обновляет родитель. */
const ItemDetails = ({ item, onChanged, onClose }) => {
  const [editing, setEditing] = useState(false);
  const [armed, setArmed]     = useState(false);
  const [hidden, setHidden]   = useState(item.is_hidden);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState("");
  const { one, Icon, color } = typeOf(item.type);

  const run = async (action, close = true) => {
    setBusy(true);
    setError("");
    try {
      await action();
      onChanged();
      if (close) { onClose(); return; }
    } catch {
      setError("That didn't work. Check the connection and try again.");
    }
    setBusy(false);
  };

  if (editing) {
    return <ItemForm item={item} onClose={onClose} onSaved={() => { onChanged(); onClose(); }} />;
  }

  return (
    <Modal label={item.name} onClose={onClose} className="item-modal">
      <div className="item-view">
        <Cover item={{ ...item, is_hidden: hidden }} />
        <div className="item-info">
          <p className="item-type" style={{ "--c": color }}>
            <Icon aria-hidden="true" /> {one}{isWishlist(item) ? ", on the wishlist" : ""}
          </p>
          <h2>{item.name}</h2>
          {item.rating != null && (
            <div className="item-score" aria-label={`Rated ${item.rating} out of 10`}>
              <b>{item.rating}</b>
              <span className="item-ticks" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < item.rating ? "is-on" : ""} />)}
              </span>
            </div>
          )}
          {item.finished_date && <p className="item-date">Finished on {formatDate(item.finished_date)}</p>}
          {item.notes && <p className="item-notes">{item.notes}</p>}
          {!item.notes && !item.finished_date && item.rating == null && !isWishlist(item) && (
            <p className="item-date">No rating, date or notes yet. Press Edit to add them.</p>
          )}
        </div>
      </div>
      {error && <p className="ui-error" role="alert">{error}</p>}
      <div className="item-actions">
        {isWishlist(item) && (
          <button type="button" className="ui-btn is-primary" disabled={busy} onClick={() => run(() => markItemComplete(item.id))}>
            <PiCheckBold /> Mark completed
          </button>
        )}
        <button type="button" className={`ui-btn ${isWishlist(item) ? "" : "is-primary"}`} disabled={busy} onClick={() => setEditing(true)}>
          <PiPencilSimpleBold /> Edit
        </button>
        <button type="button" className="ui-btn" disabled={busy}
          onClick={() => run(async () => setHidden((await toggleItemHidden(item.id)).is_hidden), false)}>
          {hidden ? <><PiEyeBold /> Show in profile</> : <><PiEyeSlashBold /> Hide from profile</>}
        </button>
        <button type="button" className={`ui-btn is-danger ${armed ? "is-armed" : ""}`} disabled={busy}
          onBlur={() => setArmed(false)}
          onClick={() => (armed ? run(() => deleteItem(item.id)) : setArmed(true))}>
          <PiTrashBold /> {armed ? "Delete for good" : "Delete"}
        </button>
      </div>
    </Modal>
  );
};

export default ItemDetails;

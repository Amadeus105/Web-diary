import { PiPlusBold, PiStarFill } from "react-icons/pi";
import Cover from "./Cover";
import { formatDate, isWishlist, typeOf } from "./mediaTypes";
import "./library.css";

/**
 * Полка с обложками. single — один ряд с прокруткой (главная), иначе полки идут рядами.
 * onAdd добавляет в конец пустое место «поставить новое».
 */
const Shelf = ({ items, onOpen, onAdd, single = false }) => (
  <ul className={`shelf ${single ? "is-single" : ""}`}>
    {items.map((item, i) => (
      <li key={item.id} className="shelf-cell" style={{ "--i": Math.min(i, 14) }}>
        <button type="button" className="shelf-item" onClick={() => onOpen(item)} aria-label={`Open ${item.name}`}>
          <Cover item={item} />
        </button>
        <div className="shelf-label">
          <strong title={item.name}>{item.name}</strong>
          <span>
            {item.rating != null && <b><PiStarFill aria-label="Rating" />{item.rating}</b>}
            {isWishlist(item) ? typeOf(item.type).one : formatDate(item.finished_date) || typeOf(item.type).one}
          </span>
        </div>
      </li>
    ))}
    {onAdd && (
      <li className="shelf-cell" style={{ "--i": Math.min(items.length, 14) }}>
        <button type="button" className="shelf-item shelf-add" onClick={onAdd}>
          <PiPlusBold aria-hidden="true" /> Add
        </button>
      </li>
    )}
  </ul>
);

export const ShelfSkeleton = ({ count = 5 }) => (
  <ul className="shelf is-single is-loading" aria-label="Loading">
    {Array.from({ length: count }, (_, i) => (
      <li key={i} className="shelf-cell"><span className="shelf-item"><span className="shelf-ghost" /></span></li>
    ))}
  </ul>
);

export default Shelf;

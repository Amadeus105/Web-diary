import { useEffect, useState } from "react";
import { PiEyeSlashBold } from "react-icons/pi";
import { thumb, thumbFallback } from "../../services/thumb";
import { typeOf } from "./mediaTypes";
import "./library.css";

/** Обложка как объёмная коробка. Пока картинка грузится (или если её нет) — тканевый переплёт с названием. */
const Cover = ({ item, className = "" }) => {
  const [state, setState] = useState("loading");   // loading | ready | broken
  const { color, Icon } = typeOf(item.type);
  useEffect(() => setState((s) => (s === "broken" ? "loading" : s)), [item.cover_url]);

  return (
    <span className={`cover ${className}`} style={{ "--c": color }}>
      <span className="cover-box">
        <span className="cover-spine" />
        <span className="cover-face">
          <span className="cover-cloth"><b>{item.name}</b><Icon aria-hidden="true" /></span>
          {item.cover_url && state !== "broken" && (
            <img src={thumb(item.cover_url)} alt="" loading="lazy" decoding="async" draggable="false"
              className={state === "ready" ? "is-ready" : ""} onLoad={() => setState("ready")} onError={thumbFallback(item.cover_url, () => setState("broken"))} />
          )}
          {item.is_hidden && <span className="cover-hidden" title="Hidden from your profile"><PiEyeSlashBold /></span>}
        </span>
      </span>
    </span>
  );
};

export default Cover;

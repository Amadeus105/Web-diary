import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PiArrowUpBold, PiCaretDownBold, PiMagnifyingGlassBold, PiTrashBold } from "react-icons/pi";
import { deleteAdminItem, deleteAdminUser, deleteWish, getAdminItems, getAdminUsers, getWishes } from "../services/api";
import Modal from "../components/ui/Modal";
import { TYPES, TYPE_KEYS, isWishlist, typeOf } from "../components/library/mediaTypes";
import "./admin.css";

const plural = (n, one) => `${n} ${one}${n === 1 ? "" : one.endsWith("sh") ? "es" : "s"}`;

/** Полоса: из каких типов состоит библиотека человека. */
const Mix = ({ items }) => (
  <span className="adm-mix" aria-hidden="true">
    {TYPE_KEYS.map((type) => {
      const n = items.filter((i) => i.type === type).length;
      return n > 0 && <i key={type} style={{ flexGrow: n, background: TYPES[type].color }} />;
    })}
  </span>
);

const UserRow = ({ user, items, open, onToggle, onDeleteUser, onDeleteItem }) => (
  <li className={open ? "is-open" : ""}>
    <div className="adm-user">
      <button type="button" className="adm-user-main" aria-expanded={open} onClick={onToggle}>
        <span className={`adm-avatar ${user.is_admin ? "is-admin" : ""}`}>{user.username.slice(0, 2).toUpperCase()}</span>
        <span className="adm-name">
          <strong>{user.username}</strong>
          <span>{user.is_admin ? "Admin" : "User"}, no. {user.id}</span>
        </span>
        <span className="adm-amount">
          {items.length ? plural(items.length, "item") : "Nothing added"}
          <Mix items={items} />
        </span>
        <PiCaretDownBold className="adm-caret" aria-hidden="true" />
      </button>
      <button type="button" className="adm-delete" disabled={user.is_admin} onClick={onDeleteUser}
        aria-label={`Delete ${user.username}`} title={user.is_admin ? "Admins can't be deleted here" : "Delete user"}>
        <PiTrashBold />
      </button>
    </div>
    {open && (
      <div className="adm-items">
        <Link to={`/u/${user.username}`}>Open profile</Link>
        {items.length > 0 && (
          <ul>
            {items.map((item) => {
              const { Icon, color, one } = typeOf(item.type);
              return (
                <li key={item.id}>
                  <Icon style={{ "--c": color }} title={one} />
                  <span>{item.name}</span>
                  <em>{isWishlist(item) ? "wishlist" : item.rating != null ? `${item.rating}/10` : ""}</em>
                  <button type="button" className="adm-delete" aria-label={`Delete ${item.name}`} onClick={() => onDeleteItem(item)}><PiTrashBold /></button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    )}
  </li>
);

const AdminPage = () => {
  const [data, setData]     = useState(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState("");

  const load = useCallback(async () => {
    try {
      const [users, items, wishes] = await Promise.all([getAdminUsers(), getAdminItems(), getWishes()]);
      setData({ users, items, wishes });
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const itemsByUser = useMemo(() => {
    const map = new Map();
    data?.items.forEach((i) => map.set(i.user_id, [...(map.get(i.user_id) ?? []), i]));
    return map;
  }, [data]);

  const ask = (options) => { setError(""); setConfirm(options); };
  const runConfirm = async () => {
    setBusy(true);
    try {
      await confirm.action();
      await load();
      setConfirm(null);
    } catch { setError("Not deleted. Try again."); }
    setBusy(false);
  };

  if (!data) {
    return (
      <div className="adm">
        <h1>Admin</h1>
        <p className="adm-quiet">{failed ? "The data didn't load. " : "Loading users and wishes"}
          {failed && <button type="button" className="ui-btn" onClick={load}>Try again</button>}
        </p>
      </div>
    );
  }

  const { users, items, wishes } = data;
  const found = users.filter((u) => u.username.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="adm">
      <header className="adm-head">
        <h1>Admin</h1>
        <p>{plural(users.length, "user")}, {plural(items.length, "item")} and {plural(wishes.length, "wish")}</p>
        <div className="adm-legend">
          {TYPE_KEYS.filter((t) => items.some((i) => i.type === t)).map((t) => (
            <span key={t}><i style={{ background: TYPES[t].color }} />{TYPES[t].many} {items.filter((i) => i.type === t).length}</span>
          ))}
        </div>
      </header>

      <div className="adm-cols">
        <section className="adm-panel">
          <div className="adm-panel-head">
            <h2>Users</h2>
            <label className="adm-search">
              <PiMagnifyingGlassBold aria-hidden="true" />
              <input className="ui-input" type="search" value={search} placeholder="Username" aria-label="Find a user"
                onChange={(e) => setSearch(e.target.value)} />
            </label>
          </div>
          {found.length === 0 && <p className="adm-quiet">No user with that name.</p>}
          <ul className="adm-users">
            {found.map((u) => {
              const own = itemsByUser.get(u.id) ?? [];
              return (
                <UserRow key={u.id} user={u} items={own} open={openId === u.id}
                  onToggle={() => setOpenId(openId === u.id ? null : u.id)}
                  onDeleteUser={() => ask({
                    title: `Delete ${u.username}?`,
                    text: `The account goes away together with ${plural(own.length, "item")}, diary pages, music and messages. This can't be undone.`,
                    button: "Delete user", action: () => deleteAdminUser(u.id),
                  })}
                  onDeleteItem={(item) => ask({
                    title: `Delete “${item.name}”?`, text: `It will disappear from ${u.username}'s library. This can't be undone.`,
                    button: "Delete item", action: () => deleteAdminItem(item.id),
                  })} />
              );
            })}
          </ul>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Wishes</h2></div>
          {wishes.length === 0 && <p className="adm-quiet">Nobody has asked for anything yet. Wishes are sent from the account menu.</p>}
          <ul className="adm-wishes">
            {[...wishes].sort((a, b) => b.upvotes - a.upvotes).map((w) => (
              <li key={w.id}>
                <span className="adm-votes" title="Votes"><PiArrowUpBold aria-hidden="true" />{w.upvotes}</span>
                <div>
                  <p>{w.content}</p>
                  <span>{w.username}, {new Date(w.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                </div>
                <button type="button" className="adm-delete" aria-label="Delete wish"
                  onClick={() => ask({
                    title: "Delete this wish?", text: `“${w.content}” from ${w.username}.`, button: "Delete wish", action: () => deleteWish(w.id),
                  })}><PiTrashBold /></button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {confirm && (
        <Modal label={confirm.title} onClose={() => !busy && setConfirm(null)} className="adm-confirm">
          <h2>{confirm.title}</h2>
          <p>{confirm.text}</p>
          {error && <p className="ui-error" role="alert">{error}</p>}
          <div className="item-actions">
            <button type="button" className="ui-btn is-danger is-armed" disabled={busy} onClick={runConfirm}>{confirm.button}</button>
            <button type="button" className="ui-btn" disabled={busy} onClick={() => setConfirm(null)}>Keep it</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AdminPage;

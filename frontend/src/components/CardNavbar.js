import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  PiBooksBold, PiCaretLeftBold, PiChatCircleBold, PiHouseBold, PiInfoBold, PiLightbulbBold,
  PiMagnifyingGlassBold, PiMoonBold, PiMusicNoteBold, PiNotebookBold, PiShieldCheckBold,
  PiSignInBold, PiSignOutBold, PiSparkleBold, PiSunBold, PiUserBold, PiUsersBold,
} from "react-icons/pi";
import { useAuth } from "../context/AuthContext";
import { getProfile } from "../services/api";
import WishesPanel from "./WishesPanel";
import PlanetMark from "./ui/PlanetMark";
import "./CardNavbar.css";

/* anim — движение иконки при наведении, см. CardNavbar.css */
const mainLinks = [
  { label: "Home",    to: "/",            Icon: PiHouseBold,           anim: "hop" },
  { label: "Library", to: "/completed",   Icon: PiBooksBold,           anim: "lean" },
  { label: "Diary",   to: "/diary",       Icon: PiNotebookBold,        anim: "turn" },
  { label: "Catalog", to: "/catalog",     Icon: PiMagnifyingGlassBold, anim: "scan" },
  { label: "Ask AI",  to: "/suggestions", Icon: PiSparkleBold,         anim: "spin" },
  { label: "Music",   to: "/music",       Icon: PiMusicNoteBold,       anim: "sway" },
];

const CardNavbar = ({ theme, toggleTheme }) => {
  const [isOpen, setIsOpen]             = useState(false);
  const [scrolled, setScrolled]         = useState(false);
  const [avatarUrl, setAvatarUrl]       = useState(null);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [showWishes, setShowWishes]     = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const dropRef   = useRef(null);
  const openerRef = useRef(null);
  const panelRef  = useRef(null);

  useEffect(() => {
    if (!user) { setAvatarUrl(null); return; }
    getProfile()
      .then((p) => setAvatarUrl(p?.avatar_url || null))
      .catch(() => setAvatarUrl(null));
  }, [user]);

  useEffect(() => {
    const onDown = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setUserDropOpen(false);
    };
    const onScroll = () => setScrolled(window.scrollY > 50);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const closeMenu = useCallback((returnFocus = true) => {
    setIsOpen(false);
    if (returnFocus) openerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") closeMenu(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, closeMenu]);

  // Переход по любой ссылке закрывает меню
  useEffect(() => { setIsOpen(false); setUserDropOpen(false); }, [pathname]);

  const handleLogout = () => {
    logout();
    setUserDropOpen(false);
    navigate("/login");
  };

  const peopleLinks = [
    { label: "Profile", to: user ? `/u/${user.username}` : "/login", Icon: PiUserBold, anim: "hop" },
    { label: "Friends", to: "/friends", Icon: PiUsersBold,       anim: "sway" },
    { label: "Chat",    to: "/chat",    Icon: PiChatCircleBold,  anim: "hop" },
    { label: "About",   to: "/about",   Icon: PiInfoBold,        anim: "turn" },
    ...(user?.is_admin ? [{ label: "Admin", to: "/admin", Icon: PiShieldCheckBold, anim: "lean" }] : []),
  ];

  const initials = user?.username?.slice(0, 2).toUpperCase() || "?";
  const avatar = (kind) => avatarUrl
    ? <img src={avatarUrl} alt="" className={`${kind}-avatar-img`} />
    : <span className={`${kind}-avatar-placeholder`}>{initials}</span>;

  const renderLink = ({ label, to, Icon, anim }, i) => (
    <NavLink key={label} to={to} end={to === "/"} className="side-link" data-anim={anim}
      style={{ "--i": i }} onClick={() => closeMenu(false)}>
      <Icon className="side-icon" aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <>
      <button ref={openerRef} type="button" className={`menu-opener ${isOpen ? "is-hidden" : ""}`}
        aria-label="Open menu" aria-expanded={isOpen} onClick={() => setIsOpen(true)}>
        <span /><span />
      </button>

      <Link to="/" className={`site-title ${isOpen || scrolled ? "is-hidden" : ""}`}>
        <PlanetMark size={24} /> Web Diary
      </Link>

      <div className="navbar-user-widget" ref={dropRef}>
        <button type="button" className="navbar-avatar-btn" aria-expanded={userDropOpen}
          title={user ? user.username : "Sign in"} onClick={() => setUserDropOpen((v) => !v)}>
          {avatar("navbar")}
          <span className="navbar-username">{user ? user.username : "Sign in"}</span>
        </button>

        <div className={`navbar-user-drop ${userDropOpen ? "open" : ""}`}>
          {user ? (
            <>
              <div className="drop-header">
                {avatar("drop")}
                <div>
                  <div className="drop-username">{user.username}</div>
                  {user.is_admin && <div className="drop-role">Admin</div>}
                </div>
              </div>
              <div className="drop-divider" />
              <Link to={`/u/${user.username}`} className="drop-item"><PiUserBold /> Profile</Link>
              <Link to="/friends" className="drop-item"><PiUsersBold /> Friends</Link>
              <Link to="/chat" className="drop-item"><PiChatCircleBold /> Chat</Link>
              <button type="button" className="drop-item"
                onClick={() => { setUserDropOpen(false); setShowWishes(true); }}>
                <PiLightbulbBold /> Wishes
              </button>
              <div className="drop-divider" />
              <button type="button" className="drop-item drop-logout" onClick={handleLogout}>
                <PiSignOutBold /> Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="drop-item"><PiSignInBold /> Sign in</Link>
          )}
        </div>
      </div>

      {showWishes && <WishesPanel onClose={() => setShowWishes(false)} />}

      <div className={`side-overlay ${isOpen ? "is-open" : ""}`} onClick={() => closeMenu()} />

      <nav ref={panelRef} className={`side ${isOpen ? "is-open" : ""}`} aria-label="Main menu"
        inert={!isOpen} tabIndex={-1}>
        <div className="side-head">
          <PlanetMark size={28} />
          <strong>Web Diary</strong>
          <button type="button" className="side-fold" aria-label="Close menu" onClick={() => closeMenu()}>
            <PiCaretLeftBold />
          </button>
        </div>

        <div className="side-links">{mainLinks.map(renderLink)}</div>
        <div className="side-links side-people">
          {peopleLinks.map((link, i) => renderLink(link, mainLinks.length + i))}
        </div>

        <div className="side-foot">
          <button type="button" className="side-link" data-anim="spin" onClick={toggleTheme}>
            {theme === "light"
              ? <PiMoonBold className="side-icon" aria-hidden="true" />
              : <PiSunBold className="side-icon" aria-hidden="true" />}
            <span>{theme === "light" ? "Dark theme" : "Light theme"}</span>
          </button>
          {user && (
            <button type="button" className="side-link is-quiet" data-anim="scan" onClick={handleLogout}>
              <PiSignOutBold className="side-icon" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
};

export default CardNavbar;

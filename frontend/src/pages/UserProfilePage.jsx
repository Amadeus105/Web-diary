import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { thumb } from "../services/thumb";
import { ProfileHeaderSkeleton, CardGridSkeleton, ActivitySkeleton } from "../components/Skeleton";
import {
  getUserActivity, getActivityComments,
  addActivityComment, deleteActivityComment,
  setHiddenCategories, setProfilePrivacy
} from "../services/api";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";
const H = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const STYLES = `
@keyframes fadeUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:none} }
@keyframes spin   { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
@media (max-width: 960px) { .profile-layout { grid-template-columns: 1fr !important; } }
`;

const TYPE_ACCENT = {
  game:"#10b981", book:"#7c3aed", movie:"#ef4444", cartoon:"#f59e0b", anime:"#ec4899",
};
const TYPE_EMOJI = { game:"🎮", book:"📚", movie:"🎬", cartoon:"🎨", anime:"⛩️" };

const ALL_CATS = [
  { key:"game",    label:"🎮 Games" },
  { key:"book",    label:"📚 Books" },
  { key:"movie",   label:"🎬 Movies" },
  { key:"cartoon", label:"🎨 Cartoons" },
  { key:"anime",   label:"⛩️ Anime" },
];

/* ── Activity comment row ── */
const CommentRow = ({ c, myId, onDelete }) => (
  <div style={{ display:"flex", gap:"8px", alignItems:"flex-start" }}>
    {c.avatar_url
      ? <img src={c.avatar_url} alt={c.username}
          style={{ width:"24px", height:"24px", borderRadius:"50%", objectFit:"cover", flexShrink:0, marginTop:"2px" }} />
      : <div style={{ width:"24px", height:"24px", borderRadius:"50%", flexShrink:0, marginTop:"2px",
          background:"linear-gradient(135deg,#7c3aed,#5b21b6)",
          display:"flex", alignItems:"center", justifyContent:"center",
          color:"white", fontWeight:"700", fontSize:"10px" }}>
          {c.username?.[0]?.toUpperCase()}
        </div>
    }
    <div style={{ flex:1, minWidth:0 }}>
      <span style={{ color:"var(--text-color)", fontWeight:"700", fontSize:"12px" }}>{c.username} </span>
      <span style={{ color:"var(--text-color)", opacity:0.7, fontSize:"12px" }}>{c.content}</span>
    </div>
    {c.user_id === myId && (
      <button onClick={() => onDelete(c.id)} style={{
        background:"none", border:"none", cursor:"pointer",
        color:"var(--text-color)", opacity:0.3, fontSize:"12px", padding:"0 2px", flexShrink:0,
      }}>✕</button>
    )}
  </div>
);

/* ── Single activity card with comments ── */
const ActivityCard = ({ a, myId }) => {
  const [open, setOpen]         = useState(false);
  const [comments, setComments] = useState([]);
  const [loadingC, setLoadingC] = useState(false);
  const [text, setText]         = useState("");
  const [sending, setSending]   = useState(false);
  const color = TYPE_ACCENT[a.item_type] || "#7c3aed";
  const emoji = TYPE_EMOJI[a.item_type]  || "📄";

  const loadComments = async () => {
    setLoadingC(true);
    try { setComments(await getActivityComments(a.id)); } catch {}
    setLoadingC(false);
  };

  const toggleComments = () => {
    if (!open) loadComments();
    setOpen(o => !o);
  };

  const handleSend = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      const c = await addActivityComment(a.id, text.trim());
      setComments(prev => [...prev, c]);
      setText("");
    } catch {}
    setSending(false);
  };

  const handleDelete = async (commentId) => {
    try { await deleteActivityComment(commentId); } catch { return; }
    setComments(prev => prev.filter(c => c.id !== commentId));
  };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr);
    const m = Math.floor(diff / 60000);
    if (m < 1)  return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <div style={{
      background:"var(--block-bg)", borderRadius:"16px",
      border:"1px solid var(--block-border)",
      overflow:"hidden", marginBottom:"10px",
    }}>
      {/* Cover strip */}
      {a.item_cover && (
        <div style={{
          height:"60px",
          background:`url(${thumb(a.item_cover)}) center/cover no-repeat`,
          position:"relative",
        }}>
          <div style={{ position:"absolute", inset:0,
            background:"linear-gradient(to right, rgba(0,0,0,0.6) 0%, transparent 60%)" }} />
        </div>
      )}

      <div style={{ padding:"12px 14px" }}>
        {/* Header */}
        <div style={{ display:"flex", alignItems:"center", gap:"8px", marginBottom:"6px" }}>
          <span style={{
            padding:"2px 8px", borderRadius:"20px", fontSize:"10px", fontWeight:"700",
            background:`${color}20`, color,
          }}>{emoji} {a.item_type}</span>
          <span style={{ color:"var(--text-color)", opacity:0.35, fontSize:"11px", marginLeft:"auto" }}>
            {timeAgo(a.created_at)}
          </span>
        </div>

        {/* Item name */}
        <p style={{ color:"var(--text-color)", fontWeight:"700", fontSize:"13px",
          margin:"0 0 4px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
          {a.item_name}
        </p>

        {/* Action + rating */}
        <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
          <span style={{ color:"var(--text-color)", opacity:0.45, fontSize:"11px" }}>
            {a.action_type === "completed" ? "✅ completed" : "🔖 added to wishlist"}
          </span>
          {a.rating && (
            <span style={{ color:"#f59e0b", fontSize:"11px", fontWeight:"700" }}>⭐ {a.rating}/10</span>
          )}
        </div>

        {/* Comments toggle */}
        <button onClick={toggleComments} style={{
          marginTop:"10px", background:"none", border:"none", cursor:"pointer",
          color:"var(--text-color)", opacity:0.45, fontSize:"11px", padding:0,
          display:"flex", alignItems:"center", gap:"4px",
        }}>
          💬 {open ? "Hide" : `Comments${a.comment_count > 0 ? ` (${a.comment_count})` : ""}`}
        </button>

        {/* Comments section */}
        {open && (
          <div style={{ marginTop:"10px", borderTop:"1px solid var(--block-border)", paddingTop:"10px" }}>
            {loadingC ? (
              <div style={{ display:"flex", justifyContent:"center", padding:"8px" }}>
                <div style={{ width:"16px", height:"16px", borderRadius:"50%",
                  border:"2px solid var(--block-border)", borderTopColor:"#7c3aed",
                  animation:"spin 0.8s linear infinite" }} />
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginBottom:"10px" }}>
                {comments.length === 0
                  ? <p style={{ color:"var(--text-color)", opacity:0.3, fontSize:"12px", margin:0 }}>
                      No comments yet
                    </p>
                  : comments.map(c => (
                      <CommentRow key={c.id} c={c} myId={myId} onDelete={handleDelete} />
                    ))
                }
              </div>
            )}

            {/* Add comment input */}
            <div style={{ display:"flex", gap:"6px" }}>
              <input
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSend()}
                placeholder="Add a comment..."
                style={{
                  flex:1, background:"rgba(255,255,255,0.04)",
                  border:"1px solid var(--block-border)", borderRadius:"8px",
                  padding:"6px 10px", color:"var(--text-color)", fontSize:"12px", outline:"none",
                }}
              />
              <button onClick={handleSend} disabled={sending || !text.trim()} style={{
                padding:"6px 12px", borderRadius:"8px", border:"none",
                background: text.trim() ? "#7c3aed" : "rgba(124,58,237,0.15)",
                color: text.trim() ? "white" : "#7c3aed",
                cursor: text.trim() ? "pointer" : "default",
                fontSize:"12px", fontWeight:"700", flexShrink:0,
                transition:"all 0.2s",
              }}>
                {sending ? "..." : "Send"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── User Activity Feed ── */
const UserActivityFeed = ({ userId, myId }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    getUserActivity(userId)
      .then(setActivities)
      .catch(() => setActivities([]))
      .finally(() => setLoading(false));
  }, [userId]);

  return (
    <div style={{
      background:"var(--block-bg)", backdropFilter:"blur(14px)",
      borderRadius:"20px", border:"1px solid var(--block-border)",
      padding:"18px", position:"relative",
    }}>
      <div style={{ position:"absolute", top:0, left:"20px", right:"20px", height:"2px",
        background:"linear-gradient(90deg,#7c3aed,transparent)", borderRadius:"0 0 4px 4px" }} />

      <p style={{ color:"var(--text-color)", opacity:0.5, fontSize:"11px",
        fontWeight:"700", letterSpacing:"0.6px", margin:"0 0 14px" }}>📋 ACTIVITY</p>

      {loading ? (
        <ActivitySkeleton count={3} />
      ) : activities.length === 0 ? (
        <p style={{ color:"var(--text-color)", opacity:0.3, fontSize:"13px",
          margin:0, textAlign:"center", padding:"16px 0" }}>
          No activity yet
        </p>
      ) : (
        <div style={{ maxHeight:"600px", overflowY:"auto", paddingRight:"2px" }}>
          {activities.map(a => (
            <ActivityCard key={a.id} a={a} myId={myId} />
          ))}
        </div>
      )}
    </div>
  );
};

/* ── Privacy settings panel (owner only) ── */
const PrivacyPanel = ({ hiddenCats, isPrivate, onSave, onTogglePrivate }) => {
  const [localHidden, setLocalHidden] = useState(hiddenCats);
  const [saved, setSaved]             = useState(false);

  const toggle = (key) =>
    setLocalHidden(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);

  const handleSave = async () => {
    try { await onSave(localHidden); } catch { return; }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div style={{
      background:"var(--block-bg)", backdropFilter:"blur(14px)",
      borderRadius:"16px", border:"1px solid var(--block-border)",
      padding:"16px", marginBottom:"16px",
    }}>
      <label style={{ display:"flex", alignItems:"center", gap:"10px", cursor:"pointer",
        color:"var(--text-color)", fontWeight:"700", fontSize:"13px", marginBottom:"14px" }}>
        <input type="checkbox" checked={isPrivate} onChange={e => onTogglePrivate(e.target.checked)}
          style={{ width:"16px", height:"16px", accentColor:"#7c3aed" }} />
        Private profile: only friends see my items and activity
      </label>
      <p style={{ color:"var(--text-color)", fontWeight:"700", fontSize:"13px", margin:"0 0 10px" }}>
        🔒 Hide categories from public profile
      </p>
      <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", marginBottom:"12px" }}>
        {ALL_CATS.map(cat => {
          const hidden = localHidden.includes(cat.key);
          return (
            <button key={cat.key} onClick={() => toggle(cat.key)} style={{
              padding:"5px 12px", borderRadius:"20px", cursor:"pointer", fontSize:"12px",
              fontWeight:"700", transition:"all 0.2s",
              border: hidden ? "2px solid #ef4444" : "2px solid var(--block-border)",
              background: hidden ? "rgba(239,68,68,0.1)" : "transparent",
              color: hidden ? "#ef4444" : "var(--text-color)",
            }}>
              {hidden ? "🙈" : "👁"} {cat.label}
            </button>
          );
        })}
      </div>
      <button onClick={handleSave} style={{
        padding:"7px 16px", borderRadius:"8px", border:"none",
        background:"#7c3aed", color:"white", cursor:"pointer",
        fontWeight:"700", fontSize:"12px",
      }}>
        {saved ? "✅ Saved!" : "💾 Save"}
      </button>
    </div>
  );
};

/* ── Small item card ── */
const ProfileItemCard = ({ item, i }) => {
  const accent = TYPE_ACCENT[item.type] ?? "#7c3aed";
  return (
    <div style={{
      borderRadius:"16px", border:"1px solid var(--block-border)",
      background:"var(--block-bg)", overflow:"hidden",
      animation:`fadeUp 0.3s ease ${i * 0.03}s both`,
    }}>
      <div style={{
        height:"130px",
        background: item.cover_url
          ? `url(${thumb(item.cover_url)}) center/cover no-repeat`
          : `${accent}18`,
        display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:"36px", position:"relative",
      }}>
        {!item.cover_url && (TYPE_EMOJI[item.type] ?? "📄")}
        <div style={{
          position:"absolute", top:"8px", left:"8px",
          padding:"2px 8px", borderRadius:"20px",
          background:"rgba(0,0,0,0.55)", color:accent,
          fontSize:"10px", fontWeight:"700",
        }}>{TYPE_EMOJI[item.type]} {item.type}</div>
        {item.status === "wishlist" && (
          <div style={{
            position:"absolute", top:"8px", right:"8px",
            padding:"2px 8px", borderRadius:"20px",
            background:"rgba(0,0,0,0.55)", color:"#f59e0b",
            fontSize:"10px", fontWeight:"700",
          }}>📋</div>
        )}
      </div>
      <div style={{ padding:"10px 12px" }}>
        <p style={{ color:"var(--text-color)", fontWeight:"700", fontSize:"13px",
          margin:"0 0 4px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
          {item.name}
        </p>
        {item.rating && (
          <p style={{ color:"#f59e0b", fontSize:"11px", margin:0 }}>
            {"★".repeat(Math.min(item.rating, 5))} {item.rating}/10
          </p>
        )}
      </div>
    </div>
  );
};

const StatChip = ({ value, label, color }) => (
  <div>
    <span style={{ color:"var(--text-color)", fontWeight:"900", fontSize:"20px" }}>{value}</span>
    <span style={{ color, opacity:0.8, fontSize:"12px", marginLeft:"5px", fontWeight:"600" }}>{label}</span>
  </div>
);

const EmptyState = () => (
  <div style={{ textAlign:"center", padding:"60px 20px", color:"var(--text-color)", opacity:0.3 }}>
    <div style={{ fontSize:"40px", marginBottom:"10px" }}>📭</div>
    <p style={{ margin:0, fontSize:"13px" }}>Nothing here yet</p>
  </div>
);

/* ── Main Page ── */
const UserProfilePage = () => {
  const { username } = useParams();
  const navigate     = useNavigate();
  const { user: me } = useAuth();

  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState("all");
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [hiddenCats, setHiddenCats]   = useState([]);

  const audioRef = useRef(null);
  const [playing, setPlaying]         = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [progress, setProgress]       = useState(0);

  useEffect(() => {
    setLoading(true);
    axios.get(`${BASE_URL}/friends/profile/${username}`, { headers: H() })
      .then(r => {
        setData(r.data);
        if (r.data.hidden_categories) {
          try { setHiddenCats(JSON.parse(r.data.hidden_categories)); } catch {}
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [username]);

  if (loading) return (
    <div style={{ maxWidth:"1100px", margin:"0 auto", padding:"24px 16px 60px" }}>
      <ProfileHeaderSkeleton />
      <div className="profile-layout" style={{ display:"grid", gridTemplateColumns:"1fr 300px", gap:"20px" }}>
        <CardGridSkeleton count={6} />
        <ActivitySkeleton count={3} />
      </div>
    </div>
  );

  if (!data) return (
    <div style={{ textAlign:"center", padding:"80px", color:"var(--text-color)", opacity:0.4 }}>
      User not found
    </div>
  );

  const isOwn = me?.username === data.username;
  const items = data.items || [];

  const gameCount    = items.filter(i => i.type === "game").length;
  const bookCount    = items.filter(i => i.type === "book").length;
  const movieCount   = items.filter(i => i.type === "movie").length;
  const cartoonCount = items.filter(i => i.type === "cartoon").length;
  const animeCount   = items.filter(i => i.type === "anime").length;
  const wishlistItems  = items.filter(i => i.status === "wishlist");
  const wishlistCount  = wishlistItems.length;

  const filtered =
    filter === "all"      ? items :
    filter === "wishlist" ? wishlistItems :
    filter === "watched"  ? items.filter(i => ["movie","cartoon","anime"].includes(i.type)) :
    items.filter(i => i.type === filter);

  const handleSavePrivacy = async (cats) => {
    await setHiddenCategories(cats);
    setHiddenCats(cats);
  };

  const handleTogglePrivate = async (value) => {
    try {
      const { is_private } = await setProfilePrivacy(value);
      setData(prev => ({ ...prev, is_private }));
    } catch {} // сообщение покажет общий обработчик ошибок
  };

  return (
    <>
      <style>{STYLES}</style>
      <audio ref={audioRef}
        onEnded={() => { setPlaying(false); setProgress(0); }}
        onTimeUpdate={() => {
          if (audioRef.current)
            setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100 || 0);
        }}
      />
      <div style={{ maxWidth:"1100px", margin:"0 auto", padding:"24px 16px 60px" }}>

        {/* Profile header */}
        <div style={{
          background:"var(--block-bg)", backdropFilter:"blur(6px)",
          borderRadius:"20px", border:"1px solid var(--block-border)",
          padding:"28px", marginBottom:"20px",
          animation:"fadeUp 0.3s ease",
          display:"flex", alignItems:"flex-start", gap:"20px", flexWrap:"wrap",
        }}>
          {/* Avatar */}
          <div style={{
            width:"80px", height:"80px", borderRadius:"50%", flexShrink:0,
            background: data.avatar_url
              ? `url(${data.avatar_url}) center/cover`
              : "linear-gradient(135deg,#7c3aed,#5b21b6)",
            display:"flex", alignItems:"center", justifyContent:"center",
            color:"white", fontWeight:"900", fontSize:"28px",
            border:"3px solid var(--block-border)",
          }}>
            {!data.avatar_url && data.username?.[0]?.toUpperCase()}
          </div>

          {/* Info */}
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ display:"flex", alignItems:"center", gap:"10px", flexWrap:"wrap", marginBottom:"6px" }}>
              <h1 style={{ color:"var(--text-color)", fontWeight:"900", fontSize:"24px",
                margin:0, letterSpacing:"-0.5px" }}>
                {data.name || data.username}
              </h1>
              {data.handle && (
                <span style={{ color:"var(--text-color)", opacity:0.45, fontSize:"14px" }}>
                  @{data.handle}
                </span>
              )}
              {data.is_private && (
                <span style={{
                  padding:"3px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"700",
                  background:"rgba(239,68,68,0.1)", color:"#ef4444",
                  border:"1px solid rgba(239,68,68,0.25)",
                }}>🔒 Private</span>
              )}
            </div>
            {data.title && (
              <p style={{ color:"var(--text-color)", opacity:0.55, fontSize:"14px", margin:"0 0 12px" }}>
                {data.title}
              </p>
            )}
            <div style={{ display:"flex", gap:"16px", flexWrap:"wrap" }}>
              {gameCount    > 0 && <StatChip value={gameCount}    label="games"    color={TYPE_ACCENT.game} />}
              {bookCount    > 0 && <StatChip value={bookCount}    label="books"    color={TYPE_ACCENT.book} />}
              {movieCount   > 0 && <StatChip value={movieCount}   label="movies"   color={TYPE_ACCENT.movie} />}
              {cartoonCount > 0 && <StatChip value={cartoonCount} label="cartoons" color={TYPE_ACCENT.cartoon} />}
              {animeCount   > 0 && <StatChip value={animeCount}   label="anime"    color={TYPE_ACCENT.anime} />}
              {wishlistCount > 0 && <StatChip value={wishlistCount} label="wishlist" color="#f59e0b" />}
            </div>
          </div>

          {/* Song of Day */}
          {(() => {
            try {
              const s = data.song_of_day ? JSON.parse(data.song_of_day) : null;
              if (!s) return null;
              const togglePlay = async () => {
                if (playing) { audioRef.current.pause(); setPlaying(false); return; }
                setLoadingPreview(true);
                try {
                  const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(s.title + " " + s.artist)}&media=music&entity=song&limit=1`);
                  const json = await res.json();
                  const url = json.results?.[0]?.previewUrl;
                  if (url) { audioRef.current.src = url; await audioRef.current.play(); setPlaying(true); }
                } catch {}
                setLoadingPreview(false);
              };
              return (
                <div style={{
                  background:"var(--block-bg)", borderRadius:"16px",
                  border:"1px solid var(--block-border)", padding:"14px 16px",
                  minWidth:"200px", maxWidth:"260px", flexShrink:0,
                }}>
                  <p style={{ color:"var(--text-color)", opacity:0.45, fontSize:"10px",
                    fontWeight:"700", letterSpacing:"0.6px", margin:"0 0 10px" }}>🎵 SONG OF THE DAY</p>
                  <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                    {s.cover_url
                      ? <img src={s.cover_url} alt={s.title} style={{ width:"40px", height:"40px", borderRadius:"8px", objectFit:"cover", flexShrink:0 }} />
                      : <div style={{ width:"40px", height:"40px", borderRadius:"8px", background:"rgba(245,158,11,0.15)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"18px", flexShrink:0 }}>🎵</div>
                    }
                    <div style={{ minWidth:0, flex:1 }}>
                      <div style={{ color:"var(--text-color)", fontWeight:"700", fontSize:"13px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{s.title}</div>
                      <div style={{ color:"var(--text-color)", opacity:0.5, fontSize:"11px" }}>{s.artist}</div>
                    </div>
                    <button onClick={togglePlay} style={{
                      width:"30px", height:"30px", borderRadius:"50%", border:"none",
                      cursor:"pointer", flexShrink:0, fontSize:"12px",
                      background: playing ? "#f59e0b" : "rgba(245,158,11,0.15)",
                      color: playing ? "white" : "#f59e0b",
                      display:"flex", alignItems:"center", justifyContent:"center",
                    }}>
                      {loadingPreview ? "⏳" : playing ? "⏸" : "▶"}
                    </button>
                  </div>
                  {playing && (
                    <div style={{ marginTop:"8px", background:"var(--block-border)", borderRadius:"4px", height:"2px" }}>
                      <div style={{ width:`${progress}%`, height:"100%", borderRadius:"4px",
                        background:"#f59e0b", transition:"width 0.5s linear" }} />
                    </div>
                  )}
                </div>
              );
            } catch { return null; }
          })()}

          {/* Actions */}
          <div style={{ display:"flex", gap:"8px", flexShrink:0, flexWrap:"wrap" }}>
            {isOwn && (
              <button onClick={() => setShowPrivacy(p => !p)} style={{
                padding:"10px 16px", borderRadius:"10px",
                border: showPrivacy ? "none" : "1px solid var(--block-border)",
                background: showPrivacy ? "#7c3aed" : "transparent",
                color: showPrivacy ? "white" : "var(--text-color)",
                fontWeight:"700", fontSize:"13px", cursor:"pointer",
              }}>🔒 Privacy</button>
            )}
            {data.is_friend && (
              <button onClick={() => navigate(`/chat/${data.user_id}`)} style={{
                padding:"10px 18px", borderRadius:"10px", border:"none",
                background:"linear-gradient(135deg,#7c3aed,#5b21b6)",
                color:"white", fontWeight:"700", fontSize:"13px", cursor:"pointer",
              }}>💬 Message</button>
            )}
            <button onClick={() => navigate("/friends")} style={{
              padding:"10px 18px", borderRadius:"10px",
              border:"1px solid var(--block-border)", background:"transparent",
              color:"var(--text-color)", fontWeight:"600", fontSize:"13px",
              cursor:"pointer", opacity:0.7,
            }}>← Back</button>
          </div>
        </div>

        {/* Privacy panel — owner only */}
        {isOwn && showPrivacy && (
          <PrivacyPanel hiddenCats={hiddenCats} isPrivate={data.is_private}
            onSave={handleSavePrivacy} onTogglePrivate={handleTogglePrivate} />
        )}

        {/* Private lock */}
        {data.is_private && !data.is_friend && !isOwn && (
          <div style={{
            background:"var(--block-bg)", borderRadius:"18px",
            border:"1px solid var(--block-border)", padding:"60px 20px",
            textAlign:"center", color:"var(--text-color)", opacity:0.4,
          }}>
            <div style={{ fontSize:"48px", marginBottom:"12px" }}>🔒</div>
            <p style={{ margin:0, fontSize:"14px" }}>This profile is private</p>
          </div>
        )}

        {/* Two-column layout */}
        {(!data.is_private || data.is_friend || isOwn) && (
          <div className="profile-layout" style={{ display:"grid", gridTemplateColumns:"1fr 300px", gap:"20px", alignItems:"start" }}>

            {/* LEFT — items grid */}
            <div>
              {items.length > 0 && (
                <>
                  {/* Filter tabs */}
                  <div style={{ display:"flex", gap:"8px", marginBottom:"16px", flexWrap:"wrap" }}>
                    {[
                      { key:"all",      label:"All",        count: items.length,                              color:"#7c3aed",          show:true },
                      { key:"game",     label:"🎮 Games",   count: gameCount,                                 color:TYPE_ACCENT.game,    show:gameCount > 0 },
                      { key:"book",     label:"📚 Books",   count: bookCount,                                 color:TYPE_ACCENT.book,    show:bookCount > 0 },
                      { key:"watched",  label:"🎬 Watched", count: movieCount + cartoonCount + animeCount,    color:TYPE_ACCENT.movie,   show:(movieCount+cartoonCount+animeCount) > 0 },
                      { key:"wishlist", label:"📋 Wishlist",count: wishlistCount,                             color:"#f59e0b",           show:wishlistCount > 0 },
                    ].filter(t => t.show).map(({ key, label, count, color }) => {
                      const active = filter === key;
                      return (
                        <button key={key} onClick={() => setFilter(active ? "all" : key)} style={{
                          padding:"7px 16px", borderRadius:"20px", cursor:"pointer",
                          border: active ? "none" : "1px solid var(--block-border)",
                          background: active ? color : "transparent",
                          color: active ? "white" : "var(--text-color)",
                          fontWeight:"700", fontSize:"12px",
                          opacity: active ? 1 : 0.55, transition:"all 0.2s",
                        }}>
                          {label}
                          <span style={{
                            marginLeft:"6px", padding:"1px 6px", borderRadius:"10px", fontSize:"10px",
                            background: active ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.07)",
                          }}>{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {filtered.length === 0 ? <EmptyState /> : (
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(150px,1fr))", gap:"12px" }}>
                      {filtered.map((item, i) => (
                        <ProfileItemCard key={item.id} item={item} i={i} />
                      ))}
                    </div>
                  )}
                </>
              )}
              {items.length === 0 && <EmptyState />}
            </div>

            {/* RIGHT — activity feed */}
            <div style={{ position:"sticky", top:"16px" }}>
              <UserActivityFeed userId={data.user_id} myId={me?.id} />
            </div>

          </div>
        )}
      </div>
    </>
  );
};

export default UserProfilePage;

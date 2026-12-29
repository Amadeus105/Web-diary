import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PiHeadphonesFill, PiMusicNoteBold, PiPauseFill, PiPlayFill, PiPlusBold, PiVinylRecordFill, PiXBold } from "react-icons/pi";

const dayOfYear = () => Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);

const readToday = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("todayListen") || "null");
    return saved?.date === new Date().toDateString() ? saved.song : null;
  } catch { return null; }
};

/** Конверт с пластинкой. Пока играет отрывок, пластинка выезжает и крутится. */
const Record = ({ song, playing }) => (
  <span className={`rec ${playing ? "is-playing" : ""}`}>
    <span className="rec-disc" style={song.cover_url ? { "--img": `url("${song.cover_url}")` } : undefined} />
    <span className="rec-sleeve">{song.cover_url ? <img src={song.cover_url} alt="" /> : <PiMusicNoteBold />}</span>
  </span>
);

const MusicCorner = ({ top100 }) => {
  const [today, setToday]     = useState(readToday);
  const [adding, setAdding]   = useState(false);
  const [search, setSearch]   = useState("");
  const [results, setResults] = useState(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);
  const songOfDay = top100.length ? top100[dayOfYear() % top100.length] : null;

  useEffect(() => {
    if (!search.trim()) { setResults(null); return; }
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(search)}&media=music&entity=song&limit=5`);
        const data = await res.json();
        if (!stale) setResults(data.results || []);
      } catch { if (!stale) setResults([]); }
    }, 400);
    return () => { stale = true; clearTimeout(t); };
  }, [search]);

  const save = (track) => {
    const song = {
      title: track.trackName, artist: track.artistName,
      cover_url: track.artworkUrl100?.replace("100x100bb", "300x300bb"),
      previewUrl: track.previewUrl, link: track.trackViewUrl,
    };
    localStorage.setItem("todayListen", JSON.stringify({ date: new Date().toDateString(), song }));
    setToday(song); setSearch(""); setAdding(false);
  };

  const clear = () => {
    localStorage.removeItem("todayListen");
    audioRef.current?.pause();
    setToday(null);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (playing) audio.pause();
    else audio.play().catch(() => setPlaying(false));
  };

  return (
    <>
      {today?.previewUrl && (
        <audio ref={audioRef} src={today.previewUrl} preload="none"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      )}

      <section className="home-panel" style={{ "--c": "#d08f1c" }}>
      <h2><PiVinylRecordFill /> Song of the day</h2>
      <div className="song">
        {songOfDay ? (
          <>
            <Record song={songOfDay} />
            <div className="song-text">
              <strong>{songOfDay.title}</strong>
              <em>{songOfDay.artist}</em>
            </div>
            {songOfDay.link && (
              <a className="song-btn" href={songOfDay.link} target="_blank" rel="noreferrer" aria-label={`Listen to ${songOfDay.title}`}><PiPlayFill /></a>
            )}
          </>
        ) : (
          <p className="home-quiet">Add songs to your <Link to="/music">Top 100</Link> and one of them will show up here every day.</p>
        )}
      </div>
      </section>

      <section className="home-panel" style={{ "--c": "#d08f1c" }}>
      <h2><PiHeadphonesFill /> Today's listen</h2>
      <div className="song">
        {today ? (
          <>
            <Record song={today} playing={playing} />
            <div className="song-text">
              <strong>{today.title}</strong>
              <em>{today.artist}</em>
            </div>
            {today.previewUrl && (
              <button type="button" className="song-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play preview"}>
                {playing ? <PiPauseFill /> : <PiPlayFill />}
              </button>
            )}
            <button type="button" className="song-btn is-quiet" onClick={clear} aria-label="Remove today's song"><PiXBold /></button>
          </>
        ) : adding ? (
          <div className="song-search">
            <input className="ui-input" type="search" autoFocus value={search} placeholder="Song or artist"
              aria-label="Find a song" onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") { setAdding(false); setSearch(""); } }} />
            {results && (
              <ul>
                {results.length === 0 && <li className="home-quiet">Nothing found</li>}
                {results.map((t) => (
                  <li key={t.trackId}>
                    <button type="button" onClick={() => save(t)}>
                      <img src={t.artworkUrl100} alt="" />
                      <span><strong>{t.trackName}</strong><em>{t.artistName}</em></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <button type="button" className="ui-btn" onClick={() => setAdding(true)}><PiPlusBold /> Pick a song for today</button>
        )}
      </div>
      </section>
    </>
  );
};

export default MusicCorner;

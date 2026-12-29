import { useEffect, useRef, useState } from "react";
import { PiArrowUpBold, PiBookmarkSimpleBold, PiCheckBold, PiShuffleBold } from "react-icons/pi";
import ParticleAgent from "../components/agent/ParticleAgent";
import { TYPES, typeOf } from "../components/library/mediaTypes";
import { createItem, getAISuggestions, getPlot } from "../services/api";
import "./agent-page.css";

const LANGUAGES = [["english", "English"], ["russian", "Русский"], ["kazakh", "Қазақша"]];
const PLOT_TYPES = ["any", "book", "game", "movie"];
const ANY = { one: "Anything", Icon: PiShuffleBold };
const PICK_TYPES = [["both", "Books and games"], ["book", "Only books"], ["game", "Only games"]];
const EXAMPLES = [["Dune", "book"], ["The Witcher 3", "game"], ["Interstellar", "movie"]];
const STATUS = {
  idle: "Ready", listening: "Listening", thinking: "Thinking", speaking: "Answering", error: "Something went wrong",
};

const errorText = (err) => {
  const status = err?.response?.status;
  if (!err?.response) return "I can't reach the server. Check the connection and ask again.";
  if (status === 429) return "Too many questions in a row. Give me a minute and ask again.";
  return "The AI service didn't answer. Ask again in a moment.";
};

/** Ответ появляется по словам. onDone вызывается, когда текст показан целиком. */
const Spoken = ({ text, onDone }) => {
  const words = useRef(text.split(/(\s+)/)).current;
  const [shown, setShown] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? words.length : 0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (shown >= words.length) { doneRef.current?.(); return; }
    const t = setTimeout(() => setShown((n) => n + 2), 45);
    return () => clearTimeout(t);
  }, [shown, words.length]);

  // Полный текст сразу доступен экранному диктору и сразу занимает своё место
  return (
    <p className="say">
      {words.slice(0, shown).join("")}
      <span className="say-rest">{words.slice(shown).join("")}</span>
    </p>
  );
};

const Pick = ({ pick, index }) => {
  const [state, setState] = useState("");
  const { one, Icon } = typeOf(pick.type);

  const save = async () => {
    setState("saving");
    try {
      await createItem({ name: pick.title, type: pick.type, status: "wishlist", notes: pick.description });
      setState("saved");
    } catch { setState("failed"); }
  };

  return (
    <li style={{ "--i": index }}>
      <Icon className="pick-icon" title={one} />
      <div>
        <strong>{pick.title}</strong>
        <p>{pick.description}</p>
      </div>
      <button type="button" className="pick-save" onClick={save} disabled={state === "saving" || state === "saved"}>
        {state === "saved" ? <><PiCheckBold /> On wishlist</> : <><PiBookmarkSimpleBold /> {state === "failed" ? "Try again" : "Wishlist"}</>}
      </button>
    </li>
  );
};

const SuggestionsPage = () => {
  const [mode, setMode]     = useState("plot");
  const [query, setQuery]   = useState("");
  const [plotType, setPlotType] = useState("any");
  const [pickType, setPickType] = useState("both");
  const [language, setLanguage] = useState(() => localStorage.getItem("plotLanguage") || "english");
  const [agent, setAgent]   = useState("idle");
  const [log, setLog]       = useState([]);
  const nextId  = useRef(1);
  const logRef  = useRef(null);
  const busy = agent === "thinking";

  useEffect(() => {
    // к началу последнего вопроса, чтобы длинный ответ читался с первой строки
    const el = logRef.current;
    const latest = el?.lastElementChild;
    if (latest && log.length) el.scrollTo({ top: latest.offsetTop - el.offsetTop, behavior: "smooth" });
  }, [log]);

  const ask = async (question, request) => {
    const id = nextId.current++;
    setLog((l) => [...l, { id, question }]);
    setAgent("thinking");
    try {
      const answer = await request();
      setLog((l) => l.map((m) => (m.id === id ? { ...m, ...answer } : m)));
      setAgent("speaking");
    } catch (err) {
      setLog((l) => l.map((m) => (m.id === id ? { ...m, error: errorText(err) } : m)));
      setAgent("error");
    }
  };

  const askPlot = (title, type = plotType) => {
    if (!title || busy) return;
    setQuery("");
    const label = (name, kind) => (kind && kind !== "any" ? `${name}, the ${typeOf(kind).one.toLowerCase()}` : name);
    ask(label(title, type), async () => {
      // Сервер сам узнаёт, книга это или игра, и возвращает правильное название
      const found = await getPlot(title, type, language);
      return { text: found.summary, question: label(found.title, found.media_type) };
    });
  };

  const askPicks = () => {
    if (busy) return;
    ask(`What should I try next? ${PICK_TYPES.find(([k]) => k === pickType)[1]}.`, async () => {
      const { intro, suggestions } = await getAISuggestions(pickType);
      return { text: intro || "Here's what I'd pick for you.", picks: suggestions };
    });
  };

  const submit = (e) => {
    e.preventDefault();
    if (mode === "plot") askPlot(query.trim()); else askPicks();
  };

  const chooseLanguage = (value) => { setLanguage(value); localStorage.setItem("plotLanguage", value); };
  const settle = () => setAgent((s) => (s === "speaking" ? "idle" : s));

  return (
    <div className="agent" data-state={agent}>
      <div className="agent-figure">
        <ParticleAgent state={agent} />
        <p className="agent-status" role="status">{STATUS[agent]}</p>
      </div>

      <div className="agent-talk">
        <div className="agent-log" ref={logRef}>
          {log.length === 0 ? (
            <div className="agent-hello">
              <h1>{mode === "plot" ? "Which story are you curious about?" : "Let's find your next one"}</h1>
              <p>
                {mode === "plot"
                  ? "Name a book, game or film. I'll tell you how it begins and keep the ending to myself."
                  : "I'll look at what you've finished in your library and suggest what could come next."}
              </p>
              {mode === "plot" && (
                <div className="agent-examples">
                  {EXAMPLES.map(([title, type]) => {
                    const { Icon } = TYPES[type];
                    return (
                      <button key={title} type="button" onClick={() => { setPlotType(type); askPlot(title, type); }}>
                        <Icon aria-hidden="true" /> {title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : log.map((m) => (
            <article key={m.id}>
              <p className="agent-ask">{m.question}</p>
              {m.text && <Spoken text={m.text} onDone={settle} />}
              {m.picks?.length > 0 && <ul className="picks">{m.picks.map((p, i) => <Pick key={i} pick={p} index={i} />)}</ul>}
              {m.error && <p className="agent-error" role="alert">{m.error}</p>}
              {!m.text && !m.error && <p className="agent-wait" aria-label="Thinking"><i /><i /><i /></p>}
            </article>
          ))}
        </div>

        <form className="agent-form" onSubmit={submit}>
          <div className="agent-modes" role="group" aria-label="What to ask">
            <button type="button" aria-pressed={mode === "plot"} onClick={() => setMode("plot")}>Plot, no spoilers</button>
            <button type="button" aria-pressed={mode === "picks"} onClick={() => setMode("picks")}>What to try next</button>
          </div>

          {mode === "plot" ? (
            <>
              <div className="agent-input">
                <input value={query} maxLength={150} placeholder="Title" aria-label="Title"
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setAgent((s) => (s === "thinking" ? s : "listening"))}
                  onBlur={() => setAgent((s) => (s === "listening" ? "idle" : s))} />
                <button type="submit" disabled={busy || !query.trim()} aria-label="Ask"><PiArrowUpBold /></button>
              </div>
              <div className="agent-options">
                <div role="group" aria-label="Type">
                  {PLOT_TYPES.map((key) => {
                    const { one, Icon } = TYPES[key] ?? ANY;
                    return <button key={key} type="button" aria-pressed={plotType === key} onClick={() => setPlotType(key)}><Icon /> {one}</button>;
                  })}
                </div>
                <div role="group" aria-label="Answer language">
                  {LANGUAGES.map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={language === key} onClick={() => chooseLanguage(key)}>{label}</button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="agent-options">
                <div role="group" aria-label="What to suggest">
                  {PICK_TYPES.map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={pickType === key} onClick={() => setPickType(key)}>{label}</button>
                  ))}
                </div>
              </div>
              <button type="submit" className="agent-go" disabled={busy}>{busy ? "Looking through your library" : "Suggest something"}</button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export default SuggestionsPage;

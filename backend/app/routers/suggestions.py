from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from .. import crud, models
from ..auth_utils import get_db, get_current_user
from pydantic import BaseModel
import httpx
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

GROQ_API_KEY  = os.getenv("GROQ_API_KEY")
# Groq время от времени отключает старые модели: новую можно указать в .env без правки кода
GROQ_MODEL    = os.getenv("GROQ_MODEL") or "openai/gpt-oss-120b"
TMDB_API_KEY  = os.getenv("TMDB_API_KEY", "").strip()

TMDB_LANG = {"russian": "ru-RU", "english": "en-US", "kazakh": "ru-RU"}
TMDB_MEDIA = {"movie": "movie", "cartoon": "tv", "anime": "tv"}


# ── Shared helper ────────────────────────────────────────────
async def call_gemini(prompt: str, max_tokens: int = 500) -> str:
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not set")

    payload = {
        "model": GROQ_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "max_completion_tokens": max_tokens,
        "temperature": 0.7,
    }
    if GROQ_MODEL.startswith("openai/gpt-oss"):
        # Модель сначала рассуждает, и эти токены идут в общий лимит: даём запас сверх ответа
        payload.update(reasoning_effort="low", include_reasoning=False, max_completion_tokens=max_tokens + 700)

    # Подробности ошибок остаются в логе: пользователю чужой ответ целиком не показываем
    unavailable = HTTPException(status_code=502, detail="AI service is unavailable")
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload
            )
        data = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.error("Groq request failed: %s", exc)
        raise unavailable

    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="AI limit reached, try again later")
    if response.status_code != 200:
        logger.error("Groq error %s: %s", response.status_code, data)
        raise unavailable

    try:
        content = data["choices"][0]["message"]["content"]
        if not content or not content.strip():
            raise KeyError("empty answer")
        # Разметка Markdown на странице не нужна, а узкие пробелы ломают поиск по названию
        return content.replace("*", "").replace("\u202f", " ").replace("\u00a0", " ").replace("\u2011", "-")
    except (KeyError, IndexError):
        logger.error("Groq unexpected response: %s", data)
        raise unavailable


# ── TMDB lookup (movies / cartoons / anime) ──────────────────
async def fetch_tmdb_overview(title: str, media_type: str, language: str) -> str | None:
    if not TMDB_API_KEY:
        return None

    tmdb_type = TMDB_MEDIA.get(media_type, "movie")
    lang_code  = TMDB_LANG.get(language, "en-US")

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            # 1. Search in requested language
            r = await client.get(
                f"https://api.themoviedb.org/3/search/{tmdb_type}",
                params={"api_key": TMDB_API_KEY, "query": title, "language": lang_code}
            )
            results = r.json().get("results", [])

            # 2. Fallback: search in English if nothing found
            if not results and lang_code != "en-US":
                r = await client.get(
                    f"https://api.themoviedb.org/3/search/{tmdb_type}",
                    params={"api_key": TMDB_API_KEY, "query": title, "language": "en-US"}
                )
                results = r.json().get("results", [])
    except (httpx.HTTPError, ValueError) as err:
        logger.warning("TMDB request failed: %s", type(err).__name__)
        return None

    if not results:
        return None

    overview = (results[0].get("overview") or "").strip()
    return overview if overview else None


# ── AI Recommendations ───────────────────────────────────────
@router.post("/suggestions/ai")
async def get_ai_suggestions(
    filter_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    items = crud.get_items(db, user_id=current_user.id)

    if not items:
        return {"intro": "Add some completed items first!", "suggestions": []}

    if filter_type and filter_type != "both":
        items = [i for i in items if i.type.lower() == filter_type.lower()]

    if not items:
        return {"intro": f"No {filter_type}s in your completed list yet!", "suggestions": []}

    items_text = "\n".join([f"- {item.name} ({item.type})" for item in items])

    if filter_type == "book":
        request_type = "5 books"
    elif filter_type == "game":
        request_type = "5 games"
    else:
        request_type = "3 books and 3 games"

    prompt = f"""Based on these completed items:
{items_text}

Recommend {request_type} the user would enjoy based on their taste.
Start with one sentence about their preferences.
Then list recommendations in this exact format on separate lines:
Title | type | one sentence why they would like it

Where type is exactly "book" or "game".
Recommend only real, officially released titles that are not in the list above. Plain text, no markdown."""

    result = await call_gemini(prompt, max_tokens=500)
    lines = result.strip().split("\n")
    intro = ""
    suggestions = []

    for line in lines:
        parts = line.split("|")
        if len(parts) == 3:
            suggestions.append({
                "title": parts[0].strip(),
                "type": parts[1].strip().lower(),
                "description": parts[2].strip()
            })
        elif line.strip() and not intro and "|" not in line:
            intro = line.strip()

    return {"intro": intro, "suggestions": suggestions}


# ── Plot Lookup ──────────────────────────────────────────────
class PlotRequest(BaseModel):
    title: str
    media_type: str = "any"   # "any" | "book" | "game" | "movie" | "cartoon" | "anime"
    language: str     # "english" | "russian" | "kazakh"


PLOT_LANGS = {
    "english": ("English", "I don't know a story with this title. Check the spelling and ask again."),
    "russian": ("Russian", "Не знаю истории с таким названием. Проверь, как оно пишется, и спроси ещё раз."),
    "kazakh":  ("Kazakh",  "Мұндай атаумен шығарманы білмеймін. Атауын тексеріп, қайта сұра."),
}
PLOT_KINDS = ("book", "game", "movie", "cartoon", "anime")
# Так отвечала прежняя версия, когда не находила название. Такие записи кэша не считаются ответом
OLD_REFUSALS = ("I don't have reliable information", "Нет достоверной информации")


def plot_prompt(title: str, media: str, language: str) -> str:
    wanted = (
        f"The user thinks it is a {media}. Prefer a well-known {media} with this title. "
        "If there is none, describe the best-known work of another kind instead."
        if media != "any" else "Pick the best-known work with this title."
    )
    return f"""A user asks what this story is about: "{title}"
It can be a book, a video game, a movie, a cartoon or an anime. The title may be misspelled or translated.
{wanted}

First line: kind | official title
where kind is exactly one of: book, game, movie, cartoon, anime. Correct typos, but keep the title in the language the user typed it in (Гарри Поттер stays Гарри Поттер).
Then a plot summary of 3-5 sentences in {language}: the setting, the main character and how the story starts.
No spoilers: no ending, no major twists. Plain text, no preamble.
If you do not know any real work with this title, reply with the single word: none"""


def parse_plot(text: str, title: str, media: str) -> dict | None:
    """Первая строка ответа — "вид | название". В старых записях кэша её нет."""
    head, _, body = text.strip().partition("\n")
    kind, bar, name = head.partition("|")
    kind = kind.strip().lower()
    if bar and kind in PLOT_KINDS:
        return {"title": name.strip() or title, "media_type": kind, "summary": body.strip()} if body.strip() else None
    if head.strip(" .").lower() == "none" or text.startswith(OLD_REFUSALS):
        return None
    return {"title": title, "media_type": media if media in PLOT_KINDS else None, "summary": text.strip()}


@router.post("/suggestions/plot")
async def get_plot(
    body: PlotRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    lang  = body.language   if body.language   in PLOT_LANGS else "english"
    media = body.media_type if body.media_type in PLOT_KINDS else "any"
    language, not_found = PLOT_LANGS[lang]

    cached = db.query(models.PlotCache).filter(
        models.PlotCache.title      == body.title,
        models.PlotCache.media_type == media,
        models.PlotCache.language   == lang,
    ).first()
    answer = parse_plot(cached.summary, body.title, media) if cached else None
    if answer:
        return answer

    # Для фильмов / мультфильмов / аниме — сначала TMDB, для остального (или если там пусто) — Groq
    summary = None
    if media in TMDB_MEDIA:
        summary = await fetch_tmdb_overview(body.title, media, lang)
    if not summary:
        summary = (await call_gemini(plot_prompt(body.title, media, language), max_tokens=450)).strip()

    answer = parse_plot(summary, body.title, media)
    if not answer and media != "any":
        # Возможно, выбран не тот тип: спрашиваем ещё раз без него
        summary = (await call_gemini(plot_prompt(body.title, "any", language), max_tokens=450)).strip()
        answer = parse_plot(summary, body.title, "any")
    if not answer:
        # В кэш не пишем: в следующий раз стоит спросить заново
        return {"title": body.title, "media_type": None, "summary": not_found}

    if cached:
        cached.summary = summary
    else:
        db.add(models.PlotCache(title=body.title, media_type=media, language=lang, summary=summary))
    db.commit()
    return answer

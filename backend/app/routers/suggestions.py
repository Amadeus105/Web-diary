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
TMDB_API_KEY  = os.getenv("TMDB_API_KEY", "").strip()

TMDB_LANG = {"russian": "ru-RU", "english": "en-US", "kazakh": "ru-RU"}
TMDB_MEDIA = {"movie": "movie", "cartoon": "tv", "anime": "tv"}


# ── Shared helper ────────────────────────────────────────────
async def call_gemini(prompt: str, max_tokens: int = 500) -> str:
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not set")

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": max_tokens,
                "temperature": 0.7,
            }
        )

    data = response.json()

    if response.status_code != 200:
        logger.error("Groq error %s: %s", response.status_code, data)
        raise HTTPException(status_code=500, detail=f"Groq error: {data}")

    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        logger.error("Groq unexpected response: %s", data)
        raise HTTPException(status_code=500, detail=f"Groq parse error: {data}")


# ── TMDB lookup (movies / cartoons / anime) ──────────────────
async def fetch_tmdb_overview(title: str, media_type: str, language: str) -> str | None:
    if not TMDB_API_KEY:
        return None

    tmdb_type = TMDB_MEDIA.get(media_type, "movie")
    lang_code  = TMDB_LANG.get(language, "en-US")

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

    if not results:
        return None

    overview = results[0].get("overview", "").strip()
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

Where type is exactly "book" or "game"."""

    result = await call_gemini(prompt, max_tokens=500)
    lines = result.strip().split("\n")
    intro = ""
    suggestions = []

    for line in lines:
        parts = line.split("|")
        if len(parts) == 3:
            suggestions.append({
                "title": parts[0].strip(),
                "type": parts[1].strip(),
                "description": parts[2].strip()
            })
        elif line.strip() and not intro and "|" not in line:
            intro = line.strip()

    return {"intro": intro, "suggestions": suggestions}


# ── Plot Lookup ──────────────────────────────────────────────
class PlotRequest(BaseModel):
    title: str
    media_type: str   # "book" | "game" | "movie"
    language: str     # "english" | "russian" | "kazakh"


PROMPTS = {
    "english": {
        "book":  lambda t: f'Write a short spoiler-free plot summary (3-5 sentences) for the well-known book "{t}". No ending, no major twists. Describe the setting, main character and what the story is about at the start. If you are not confident this is a real book you know, reply only with: "I don\'t have reliable information about this title." Reply in English only. No preamble.',
        "game":  lambda t: f'Write a short spoiler-free plot summary (3-5 sentences) for the well-known video game "{t}". No ending, no major twists. Describe the setting, main character and what the story is about at the start. If you are not confident this is a real game you know, reply only with: "I don\'t have reliable information about this title." Reply in English only. No preamble.',
        "movie": lambda t: f'Write a short spoiler-free plot summary (3-5 sentences) for the well-known movie "{t}". No ending, no major twists. Describe the setting, main character and what the story is about at the start. If you are not confident this is a real movie you know, reply only with: "I don\'t have reliable information about this title." Reply in English only. No preamble.',
    },
    "russian": {
        "book":  lambda t: f'Напиши короткий пересказ книги "{t}" без спойлеров (3-5 предложений). Не раскрывай концовку и ключевые повороты сюжета. Опиши сеттинг, главного героя и завязку сюжета. Если ты не уверен что это реальная известная книга — ответь только: "Нет достоверной информации об этом произведении." Отвечай ТОЛЬКО на русском языке. Без вводных слов.',
        "game":  lambda t: f'Напиши короткий пересказ видеоигры "{t}" без спойлеров (3-5 предложений). Не раскрывай концовку и ключевые повороты сюжета. Опиши сеттинг, главного героя и завязку сюжета. Если ты не уверен что это реальная известная игра — ответь только: "Нет достоверной информации об этом произведении." Отвечай ТОЛЬКО на русском языке. Без вводных слов.',
        "movie": lambda t: f'Напиши короткий пересказ фильма "{t}" без спойлеров (3-5 предложений). Не раскрывай концовку и ключевые повороты сюжета. Опиши сеттинг, главного героя и завязку сюжета. Если ты не уверен что это реальный известный фильм — ответь только: "Нет достоверной информации об этом произведении." Отвечай ТОЛЬКО на русском языке. Без вводных слов.',
    },
    "kazakh": {
        "book":  lambda t: f'"{t}" кітабының спойлерсіз қысқаша мазмұнын жаз (3-5 сөйлем). Соңын және негізгі бұрылыстарды ашпа. Кейіпкерді, оқиға орнын және сюжеттің басын сипатта. ТЕК қазақ тілінде жауап бер. Кіріспесіз.',
        "game":  lambda t: f'"{t}" видеойынының спойлерсіз қысқаша мазмұнын жаз (3-5 сөйлем). Соңын және негізгі бұрылыстарды ашпа. Кейіпкерді, оқиға орнын және сюжеттің басын сипатта. ТЕК қазақ тілінде жауап бер. Кіріспесіз.',
        "movie": lambda t: f'"{t}" фильмінің спойлерсіз қысқаша мазмұнын жаз (3-5 сөйлем). Соңын және негізгі бұрылыстарды ашпа. Кейіпкерді, оқиға орнын және сюжеттің басын сипатта. ТЕК қазақ тілінде жауап бер. Кіріспесіз.',
    },
}


@router.post("/suggestions/plot")
async def get_plot(
    body: PlotRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    lang  = body.language   if body.language   in PROMPTS            else "english"
    media = body.media_type if body.media_type in PROMPTS["english"] else "book"

    # Проверяем кэш
    cached = db.query(models.PlotCache).filter(
        models.PlotCache.title      == body.title,
        models.PlotCache.media_type == media,
        models.PlotCache.language   == lang,
    ).first()

    if cached:
        return {"title": body.title, "summary": cached.summary}

    # Нет в кэше — получаем описание
    summary = None

    # Для фильмов / мультфильмов / аниме — сначала TMDB
    if media in ("movie", "cartoon", "anime"):
        summary = await fetch_tmdb_overview(body.title, media, lang)
        if summary:
            logger.info("TMDB hit for: %s", body.title)

    # Для книг / игр (или если TMDB ничего не нашёл) — Groq
    if not summary:
        prompt  = PROMPTS[lang][media](body.title)
        summary = await call_gemini(prompt, max_tokens=300)
        summary = summary.strip()

    # Сохраняем в кэш
    db.add(models.PlotCache(title=body.title, media_type=media, language=lang, summary=summary))
    db.commit()

    return {"title": body.title, "summary": summary}
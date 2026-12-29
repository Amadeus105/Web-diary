from fastapi import APIRouter, HTTPException, Query
import asyncio
import httpx
import logging
import os
import time

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/catalog")

RAWG_API_KEY        = os.getenv("RAWG_API_KEY")
GOOGLE_BOOKS_API_KEY = os.getenv("GOOGLE_BOOKS_API_KEY")
TMDB_API_KEY        = os.getenv("TMDB_API_KEY")
TMDB_ANIMATION_GENRE = 16


async def fetch_json(method: str, url: str, **kwargs) -> dict:
    """Запрос к внешнему каталогу; сбой на их стороне превращается в 502."""
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.request(method, url, **kwargs)
            response.raise_for_status()
            return response.json()
    except (httpx.HTTPError, ValueError) as err:
        # Текст ошибки httpx содержит URL с ключом API, поэтому в лог идёт только тип
        status = getattr(getattr(err, "response", None), "status_code", "")
        logger.warning("Catalog request to %s failed: %s %s", httpx.URL(url).host, type(err).__name__, status)
        raise HTTPException(status_code=502, detail="Catalog service is unavailable")

async def google_books(q: str) -> list[dict]:
    data = await fetch_json(
        "GET", "https://www.googleapis.com/books/v1/volumes",
        params={"q": q, "maxResults": 20, "key": GOOGLE_BOOKS_API_KEY},
    )
    books = []
    for item in data.get("items", []):
        info = item.get("volumeInfo", {})
        books.append({
            "id": item.get("id"),
            "title": info.get("title", "Unknown"),
            "authors": info.get("authors", []),
            "description": info.get("description", ""),
            "genre": info.get("categories", []),
            "cover": (info.get("imageLinks", {}).get("thumbnail") or "").replace("http://", "https://") or None,
            "year": (info.get("publishedDate") or "")[:4] or None,
            "type": "book",
        })
    return books


async def apple_books(q: str) -> list[dict]:
    """Apple Books работает без ключа. Одну книгу он отдаёт много раз в разных изданиях, оставляем по одной."""
    data = await fetch_json(
        "GET", "https://itunes.apple.com/search",
        params={"term": q, "media": "ebook", "limit": 40, "country": "us"},
    )
    books = {}
    for item in data.get("results", []):
        title, author = item.get("trackName") or "Unknown", item.get("artistName")
        books.setdefault((title.lower(), (author or "").lower()), {
            "id": str(item.get("trackId")),
            "title": title,
            "authors": [author] if author else [],
            "description": item.get("description") or "",
            "genre": item.get("genres") or [],
            "cover": (item.get("artworkUrl100") or "").replace("100x100bb", "400x600bb") or None,
            "year": None,   # Apple знает только дату электронного издания, а не книги
            "type": "book",
        })
    return list(books.values())[:20]


async def open_library_books(q: str) -> list[dict]:
    """Open Library работает без ключа."""
    data = await fetch_json(
        "GET", "https://openlibrary.org/search.json",
        params={"q": q, "limit": 20, "fields": "key,title,author_name,first_publish_year,cover_i"},
    )
    return [{
        "id": item.get("key"),
        "title": item.get("title", "Unknown"),
        "authors": (item.get("author_name") or [])[:3],
        "description": "",
        "genre": [],
        "cover": f"https://covers.openlibrary.org/b/id/{item['cover_i']}-L.jpg" if item.get("cover_i") else None,
        "year": str(item["first_publish_year"]) if item.get("first_publish_year") else None,
        "type": "book",
    } for item in data.get("docs", [])]


# Если Google отказал (ключ истёк, кончилась квота), час не тратим на него время
GOOGLE_PAUSE = 3600
google_paused_until = 0.0


@router.get("/books")
async def search_books(q: str = Query(...)):
    global google_paused_until
    if GOOGLE_BOOKS_API_KEY and time.monotonic() >= google_paused_until:
        try:
            return await google_books(q)
        except HTTPException:
            google_paused_until = time.monotonic() + GOOGLE_PAUSE
            logger.warning("Google Books is unavailable (check GOOGLE_BOOKS_API_KEY), using Apple Books")
    try:
        books = await apple_books(q)
    except HTTPException:
        books = []
    return books or await open_library_books(q)

@router.get("/games")
async def search_games(q: str = Query(...)):
    data = await fetch_json(
        "GET",
        "https://api.rawg.io/api/games",
        params={"key": RAWG_API_KEY, "search": q, "page_size": 20}
    )
    games = []
    for item in data.get("results", []):
        games.append({
            "id": str(item.get("id")),
            "title": item.get("name", "Unknown"),
            "description": item.get("description", ""),
            "genre": [g["name"] for g in item.get("genres", [])],
            "cover": item.get("background_image", None),
            "year": str(item.get("released", ""))[:4] if item.get("released") else None,
            "type": "game"
        })
    return games


# ── Movies ───────────────────────────────────────────────────
@router.get("/movies")
async def search_movies(q: str = Query(...)):
    if not TMDB_API_KEY:
        return []
    data = await fetch_json(
        "GET",
        "https://api.themoviedb.org/3/search/movie",
        params={"api_key": TMDB_API_KEY, "query": q, "language": "en-US", "page": 1}
    )
    results = []
    for item in data.get("results", [])[:20]:
        poster = item.get("poster_path")
        results.append({
            "id": str(item.get("id")),
            "title": item.get("title", "Unknown"),
            "description": item.get("overview", ""),
            "cover": f"https://image.tmdb.org/t/p/w500{poster}" if poster else None,
            "year": str(item.get("release_date", ""))[:4] if item.get("release_date") else None,
            "type": "movie"
        })
    return results


# ── Cartoons ─────────────────────────────────────────────────
@router.get("/cartoons")
async def search_cartoons(q: str = Query(...)):
    if not TMDB_API_KEY:
        return []
    # У поиска TMDB нет фильтра по жанру, поэтому анимацию отбираем сами
    params = {"api_key": TMDB_API_KEY, "query": q, "language": "en-US", "page": 1}
    data, tv_data = await asyncio.gather(
        fetch_json("GET", "https://api.themoviedb.org/3/search/movie", params=params),
        fetch_json("GET", "https://api.themoviedb.org/3/search/tv", params=params),
    )

    def animated(payload):
        return [i for i in payload.get("results", []) if TMDB_ANIMATION_GENRE in i.get("genre_ids", [])][:10]

    results = []
    for item in animated(data):
        poster = item.get("poster_path")
        results.append({
            "id": f"movie-{item.get('id')}",
            "title": item.get("title", "Unknown"),
            "description": item.get("overview", ""),
            "cover": f"https://image.tmdb.org/t/p/w500{poster}" if poster else None,
            "year": str(item.get("release_date", ""))[:4] if item.get("release_date") else None,
            "type": "cartoon"
        })
    for item in animated(tv_data):
        poster = item.get("poster_path")
        results.append({
            "id": f"tv-{item.get('id')}",
            "title": item.get("name", "Unknown"),
            "description": item.get("overview", ""),
            "cover": f"https://image.tmdb.org/t/p/w500{poster}" if poster else None,
            "year": str(item.get("first_air_date", ""))[:4] if item.get("first_air_date") else None,
            "type": "cartoon"
        })
    return results[:20]


# ── Anime ─────────────────────────────────────────────────────
@router.get("/anime")
async def search_anime(q: str = Query(...)):
    # AniList GraphQL API — free, no key needed
    query = """
    query ($search: String) {
      Page(perPage: 20) {
        media(search: $search, type: ANIME) {
          id
          title { romaji english }
          description(asHtml: false)
          coverImage { large }
          seasonYear
        }
      }
    }
    """
    data = await fetch_json(
        "POST",
        "https://graphql.anilist.co",
        json={"query": query, "variables": {"search": q}},
        headers={"Content-Type": "application/json"}
    )
    results = []
    for item in data.get("data", {}).get("Page", {}).get("media", []):
        title = item.get("title", {})
        results.append({
            "id": str(item.get("id")),
            "title": title.get("english") or title.get("romaji") or "Unknown",
            "description": item.get("description") or "",
            "cover": item.get("coverImage", {}).get("large"),
            "year": str(item.get("seasonYear")) if item.get("seasonYear") else None,
            "type": "anime"
        })
    return results
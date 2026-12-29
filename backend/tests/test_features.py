import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text

from app import models
from app.database import Base, SessionLocal, engine
from app.limiter import limiter
from app.main import app
from app.migrations import add_missing_columns
from app.routers import catalog, suggestions

client = TestClient(app)
PNG = "data:image/png;base64,iVBORw0KGgo="


@pytest.fixture(autouse=True)
def setup_db():
    limiter.enabled = False
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


class User:
    def __init__(self, name):
        body = {"username": name, "password": "testpass"}
        self.name = name
        self.id = client.post("/auth/register", json=body).json()["id"]
        self.token = client.post("/auth/login", json=body).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def __getattr__(self, method):  # user.get("/path"), user.post(...)
        return lambda url, **kw: client.request(method.upper(), url, headers=self.headers, **kw)


def befriend(a, b):
    a.post(f"/friends/request/{b.name}")
    request = b.get("/friends/requests").json()[0]
    assert b.post(f"/friends/accept/{request['id']}").status_code == 200


# ── Дневник ──────────────────────────────────────────────────
def test_diary_starts_empty_and_saves_fields():
    u = User("anna")
    assert u.get("/diary/").json() == []

    page = u.post("/diary/", json={"entry_date": "2026-12-30"}).json()
    assert (page["page_number"], page["paper"], page["entry_date"]) == (1, "lined", "2026-12-30")

    # Поля сохраняются независимо: рисунок не затирает текст
    u.put(f"/diary/{page['id']}", json={"content": "<b>привет</b>", "title": "День", "mood": "good"})
    u.put(f"/diary/{page['id']}", json={"drawing_data": PNG, "paper": "dots"})
    saved = u.get("/diary/").json()[0]
    assert saved["content"] == "<b>привет</b>"
    assert (saved["title"], saved["mood"], saved["paper"], saved["drawing_data"]) == ("День", "good", "dots", PNG)

    # null снимает настроение, но не ломает обязательные поля
    saved = u.put(f"/diary/{page['id']}", json={"mood": None, "paper": None}).json()
    assert (saved["mood"], saved["paper"]) == (None, "dots")


def test_diary_insert_and_delete_keep_numbers_consistent():
    u = User("anna")
    first, second = (u.post("/diary/", json={"title": t}).json() for t in ("1", "2"))
    u.post("/diary/", json={"title": "1.5", "after_id": first["id"]})

    pages = u.get("/diary/").json()
    assert [(p["title"], p["page_number"]) for p in pages] == [("1", 1), ("1.5", 2), ("2", 3)]
    assert next(p for p in pages if p["id"] == second["id"])["updated_at"] == second["updated_at"]

    assert u.delete(f"/diary/{first['id']}").status_code == 200
    assert [(p["title"], p["page_number"]) for p in u.get("/diary/").json()] == [("1.5", 1), ("2", 2)]


def test_diary_is_private_and_validated():
    a, b = User("anna"), User("boris")
    page = a.post("/diary/").json()
    assert b.put(f"/diary/{page['id']}", json={"content": "x"}).status_code == 404
    assert b.delete(f"/diary/{page['id']}").status_code == 404
    assert b.post("/diary/", json={"after_id": page["id"]}).status_code == 404
    assert b.get("/diary/").json() == []
    assert a.put(f"/diary/{page['id']}", json={"drawing_data": "https://evil.test/x.png"}).status_code == 422
    assert a.put(f"/diary/{page['id']}", json={"paper": "stone"}).status_code == 422


# ── Чат ──────────────────────────────────────────────────────
def test_history_returns_latest_messages_and_marks_read():
    a, b = User("anna"), User("boris")
    with SessionLocal() as db:
        db.add_all([models.Message(sender_id=a.id, receiver_id=b.id, content=str(i)) for i in range(130)])
        db.commit()
    assert b.get("/chat/unread").json() == {"unread": 130}
    history = [m["content"] for m in b.get(f"/chat/history/{a.id}").json()]
    assert history == [str(i) for i in range(30, 130)]
    assert b.get("/chat/unread").json() == {"unread": 0}


def test_websocket_multiple_tabs_and_bad_input():
    a, b = User("anna"), User("boris")
    # Один общий event loop на все сокеты, как у настоящего сервера
    with TestClient(app) as c, \
         c.websocket_connect(f"/chat/ws/{a.token}") as sender, \
         c.websocket_connect(f"/chat/ws/{b.token}") as tab1:
        with c.websocket_connect(f"/chat/ws/{b.token}") as tab2:
            sender.send_text("not json")
            sender.send_json({"receiver_id": 9999, "content": "никому"})
            sender.send_json({"receiver_id": b.id, "content": "раз"})
            assert [ws.receive_json()["content"] for ws in (sender, tab1, tab2)] == ["раз"] * 3
        # Вторая вкладка закрыта, первая продолжает получать сообщения
        sender.send_json({"receiver_id": b.id, "content": "два"})
        assert tab1.receive_json()["content"] == "два"
    assert b.post(f"/chat/read/{a.id}").status_code == 200
    assert b.get("/chat/unread").json() == {"unread": 0}


# ── Приватность ──────────────────────────────────────────────
def test_private_profile_hides_activity_from_strangers():
    owner, friend, stranger = User("owner"), User("friend"), User("stranger")
    befriend(owner, friend)
    owner.post("/items/", json={"name": "Dune", "type": "book"})
    activity_id = stranger.get(f"/activity/user/{owner.id}").json()[0]["id"]

    assert owner.patch("/profile/privacy", json={"is_private": True}).json() == {"is_private": True}
    assert stranger.get(f"/activity/user/{owner.id}").json() == []
    assert stranger.get(f"/activity/{activity_id}/comments").status_code == 404
    assert stranger.post(f"/activity/{activity_id}/comment", json={"content": "hi"}).status_code == 404
    assert stranger.get("/friends/profile/owner").json()["items"] == []
    assert len(friend.get(f"/activity/user/{owner.id}").json()) == 1
    assert friend.post(f"/activity/{activity_id}/comment", json={"content": "hi"}).status_code == 200


def test_hidden_items_and_categories_do_not_leak_into_feed():
    owner, friend = User("owner"), User("friend")
    befriend(owner, friend)
    secret = owner.post("/items/", json={"name": "Secret", "type": "book"}).json()
    owner.post("/items/", json={"name": "Anime", "type": "anime"})
    owner.post("/items/", json={"name": "Open", "type": "game"})
    owner.patch(f"/items/{secret['id']}/toggle-hidden")
    # Работает и без заранее созданного профиля
    assert owner.patch("/profile/hidden-categories", json={"categories": ["anime"]}).status_code == 200

    for url in ("/friends/feed", f"/activity/user/{owner.id}"):
        assert [a["item_name"] for a in friend.get(url).json()] == ["Open"]
    assert len(owner.get(f"/activity/user/{owner.id}").json()) == 3


# ── Админка, валидация, миграции ─────────────────────────────
def test_admin_deletes_user_with_data_and_keeps_others():
    admin, victim, other = User("admin"), User("victim"), User("other")
    with SessionLocal() as db:
        db.get(models.User, admin.id).is_admin = True
        db.add(models.Message(sender_id=victim.id, receiver_id=other.id, content="hi"))
        db.commit()
    befriend(victim, other)
    victim.post("/items/", json={"name": "Dune", "type": "book"})
    other.post("/items/", json={"name": "Portal", "type": "game"})
    activity = victim.get(f"/activity/user/{victim.id}").json()[0]["id"]
    other.post(f"/activity/{activity}/comment", json={"content": "nice"})
    victim.post("/music/", json={"title": "t", "artist": "a", "list_type": "top100"})
    victim.post("/profile/", json={"name": "V"})
    victim.post("/wishes/", json={"content": "wish"})
    victim.post("/diary/")

    assert other.delete(f"/admin/users/{victim.id}").status_code == 403
    assert admin.delete(f"/admin/users/{victim.id}").status_code == 200
    assert {u["username"] for u in admin.get("/admin/users").json()} == {"admin", "other"}
    assert [i["name"] for i in other.get("/items/").json()] == ["Portal"]


def test_rating_range():
    u = User("anna")
    assert u.post("/items/", json={"name": "x", "type": "game", "rating": 11}).status_code == 422
    assert u.post("/items/", json={"name": "x", "type": "game", "rating": 10}).status_code == 200


def test_telegram_can_be_relinked():
    a, b = User("anna"), User("boris")
    for user in (a, b, b):
        assert user.post("/auth/link-telegram", json={"telegram_id": "42"}).status_code == 200


def test_migration_adds_columns_and_keeps_data():
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE diary_pages"))
        conn.execute(text("CREATE TABLE diary_pages (id INTEGER PRIMARY KEY, content TEXT)"))
        conn.execute(text("INSERT INTO diary_pages (id, content) VALUES (1, 'старое')"))
    assert len(add_missing_columns(engine)) == 5
    assert add_missing_columns(engine) == []
    with engine.begin() as conn:
        assert tuple(conn.execute(text("SELECT content, paper, title FROM diary_pages")).one()) == ("старое", "lined", None)
    assert "mood" in {c["name"] for c in inspect(engine).get_columns("diary_pages")}


# ── Каталог и ИИ ─────────────────────────────────────────────
def test_books_fall_back_to_sources_without_key(monkeypatch):
    calls = []

    async def fake_fetch(method, url, **kwargs):
        calls.append(url)
        if "googleapis" in url:
            raise HTTPException(status_code=502, detail="expired key")
        if "itunes" in url:
            edition = {"trackId": 5, "trackName": "1984", "artistName": "George Orwell", "artworkUrl100": "https://a/100x100bb.jpg"}
            return {"results": [edition, {**edition, "trackId": 6}] if kwargs["params"]["term"] == "1984" else []}
        return {"docs": [{"key": "/works/1", "title": "1984", "author_name": ["George Orwell"], "cover_i": 7}]}

    monkeypatch.setattr(catalog, "fetch_json", fake_fetch)
    monkeypatch.setattr(catalog, "GOOGLE_BOOKS_API_KEY", "expired")
    monkeypatch.setattr(catalog, "google_paused_until", 0.0)
    for _ in range(2):
        [book] = client.get("/catalog/books", params={"q": "1984"}).json()   # издания склеены
        assert (book["title"], book["authors"], book["cover"]) == ("1984", ["George Orwell"], "https://a/400x600bb.jpg")
    # Apple ничего не нашёл — остаётся Open Library
    assert client.get("/catalog/books", params={"q": "rare"}).json()[0]["cover"].endswith("/7-L.jpg")
    assert len([u for u in calls if "googleapis" in u]) == 1   # второй раз в Google не идём


def test_plot_finds_kind_and_does_not_cache_refusals(monkeypatch):
    u, answers = User("anna"), ["none", "none", "none", "game | Mortal Kombat\nA tournament.", "must not be asked"]

    async def fake_ai(prompt, max_tokens=500):
        return answers.pop(0)

    monkeypatch.setattr(suggestions, "call_gemini", fake_ai)
    db = SessionLocal()   # отказ, сохранённый прежней версией
    db.add(models.PlotCache(title="Mortal Combat", media_type="book", language="english",
                            summary="I don't have reliable information about this title."))
    db.commit()
    db.close()

    ask = lambda: u.post("/suggestions/plot", json={"title": "Mortal Combat", "media_type": "book", "language": "english"}).json()
    assert ask()["media_type"] is None
    found = {"title": "Mortal Kombat", "media_type": "game", "summary": "A tournament."}
    assert ask() == found
    assert ask() == found   # теперь из кэша
    assert answers == ["must not be asked"]

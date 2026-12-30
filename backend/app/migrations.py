"""Небольшие безопасные миграции при старте.

``Base.metadata.create_all`` создаёт новые таблицы, но не добавляет новые
колонки в уже существующие. Здесь недостающие колонки добавляются через
ALTER TABLE. Ничего не удаляется и не переписывается, повторный запуск
ничего не меняет.
"""
import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

logger = logging.getLogger(__name__)

# таблица → {колонка: SQL-тип}
NEW_COLUMNS = {
    "diary_pages": {
        "text_color": "VARCHAR NOT NULL DEFAULT '#2a2a3a'",
        "title": "VARCHAR(120)",
        "mood": "VARCHAR(20)",
        "paper": "VARCHAR(20) NOT NULL DEFAULT 'lined'",
        "entry_date": "DATE",
    },
}


# Поиск по этим колонкам идёт почти в каждом запросе; Postgres сам их не индексирует
INDEXES = {
    "items": ["user_id"],
    "songs": ["user_id"],
    "diary_pages": ["user_id"],
    "friendships": ["requester_id", "addressee_id"],
    "messages": ["sender_id", "receiver_id"],
    "activity_feed": ["user_id"],
    "activity_comments": ["activity_id"],
    "plot_cache": ["title"],
}


def add_missing_indexes(engine: Engine) -> None:
    with engine.begin() as conn:
        tables = set(inspect(conn).get_table_names())
        for table, columns in INDEXES.items():
            if table not in tables:
                continue
            for column in columns:
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS ix_{table}_{column} ON {table} ({column})"))


def add_missing_columns(engine: Engine) -> list[str]:
    added = []
    with engine.begin() as conn:
        inspector = inspect(conn)
        tables = set(inspector.get_table_names())
        for table, columns in NEW_COLUMNS.items():
            if table not in tables:
                continue
            existing = {c["name"] for c in inspector.get_columns(table)}
            for name, ddl in columns.items():
                if name in existing:
                    continue
                # IF NOT EXISTS защищает от гонки двух воркеров (только Postgres)
                guard = "IF NOT EXISTS " if engine.dialect.name == "postgresql" else ""
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {guard}{name} {ddl}"))
                added.append(f"{table}.{name}")
    if added:
        logger.info("Добавлены колонки: %s", ", ".join(added))
    return added

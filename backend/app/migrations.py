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

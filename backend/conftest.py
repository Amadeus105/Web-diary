# backend/conftest.py
"""Тесты никогда не трогают рабочую базу.

По умолчанию используется временный SQLite-файл. Чтобы прогнать те же тесты
на Postgres, задайте TEST_DATABASE_URL с базой, в имени которой есть «test»:
все таблицы в ней пересоздаются.
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(__file__))

_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
_url = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{_tmp.name}/diary_test.db"
if "test" not in _url.rsplit("/", 1)[-1]:
    raise RuntimeError("TEST_DATABASE_URL должен указывать на базу с «test» в имени")

# Важно сделать это до импорта app: движок создаётся при импорте
os.environ["DATABASE_URL"] = _url
os.environ["SECRET_KEY"] = "tests-only"

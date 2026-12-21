import archive
import pytest


@pytest.fixture
def study_db(tmp_path, monkeypatch):
    archive.database.cache_clear()
    monkeypatch.setenv("ARK_DB", str(tmp_path / "studies.sqlite3"))
    yield
    archive.database.cache_clear()

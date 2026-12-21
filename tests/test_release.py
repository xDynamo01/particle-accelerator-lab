"""Release gates using disposable databases and bounded live allocations."""

import gc
import tracemalloc

import archive
import concept
import studies
from test_api import request


def test_damaged_images(study_db):
    key = request("POST", "studies/concept", json={"heat": 0}).json()["id"]
    truncated = studies.image_for(key)[:48]
    with archive.database().begin() as c:
        c.execute(
            studies.table.update()
            .where(studies.table.c.id == key)
            .values(image=truncated)
        )
        c.execute(archive.runs.insert().values(id=key, image=b"invalid"))
    for path in (f"studies/{key}", f"studies/{key}/export/h5", f"runs/{key}"):
        assert request("GET", path).status_code == 409
    assert studies.image_for(key) == truncated
    assert request("POST", "studies/concept", json={"heat": 0}).is_success


def test_archive_live_memory():
    record = concept.simulate(concept.Concept(heat=40000))

    def cycle():
        for _ in range(25):
            studies.decode(studies.encode(record))
        gc.collect()
        return tracemalloc.get_traced_memory()[0]

    tracemalloc.start()
    try:
        cycle()
        start = cycle()
        end = cycle()
        print(f"Live Python delta after 25 archive cycles: {end - start} bytes")
        assert end - start < 256 * 1024
    finally:
        tracemalloc.stop()

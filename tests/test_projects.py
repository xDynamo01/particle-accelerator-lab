from test_api import request


def test_projects(study_db):
    data = {"name": "Lab", "version": 1, "experiments": [{"schema": 1, "parts": []}]}
    row = request("POST", "projects", json=data).json()
    p = request("GET", "projects/" + row["id"]).json()
    assert p["version"] == 2 and p["entries"][0]["mode"] == "studio"
    assert request("POST", "projects?key=" + row["id"], json=p).status_code == 409
    assert (
        request("POST", "projects", json={"version": 3, "name": "X"}).status_code == 422
    )


def test_hdf(study_db):
    a = request("POST", "studies/concept", json={"heat": 0}).json()
    image = request("GET", f"studies/{a['id']}/export/h5").content
    assert (
        request("POST", "projects/import/h5", content=image).json()[0]["payload"][
            "samples"
        ]
        == a["samples"]
    )
    assert request("POST", "projects/import/h5", content=image[:50]).status_code == 422


def test_restore_volume(study_db):
    import archive
    import pic
    import projects
    import studies

    d = pic.PIC(cells=8)
    r = studies.save("pic", d, pic.simulate(d))
    series, inputs = projects.decode(studies.image_for(r["id"]))
    assert series["payload"]["volumes"]["potential"] == r["potential"]
    assert inputs["payload"] == d.model_dump()
    doc = {"schema": 1, "parts": []}
    image = archive.encode({"run": {"experiment": doc, "samples": [[0.0] * 8]}})
    assert projects.decode(image)[1]["payload"] == doc

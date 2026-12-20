from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="A.R.K.", version="0.1.0")


class Health(BaseModel):
    status: str = "ok"
    schema_version: int = 1
    version: str = app.version


@app.get("/api/v1/health")
def health() -> Health:
    return Health()

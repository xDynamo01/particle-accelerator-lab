import asyncio

from api import app
from httpx import ASGITransport, AsyncClient


def request(method, path, **kwargs):
    async def send():
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.request(method, "/api/v1/" + path, **kwargs)

    return asyncio.run(send())


def test_health():
    assert request("GET", "health").json() == {
        "status": "ok",
        "schema_version": 1,
        "version": app.version,
    }

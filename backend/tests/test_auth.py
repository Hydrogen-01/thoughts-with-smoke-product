from datetime import timedelta

import pytest
from httpx import AsyncClient
from pydantic import ValidationError

from app.core.config import Settings


async def test_missing_authorization_header_returns_401(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/notes")
    assert resp.status_code == 401
    body = resp.json()
    assert body["code"] == "UNAUTHORIZED"
    assert body["status"] == 401


async def test_expired_token_returns_401(client: AsyncClient, make_token) -> None:
    expired = make_token(exp_delta=timedelta(minutes=-5))
    resp = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {expired}"})
    assert resp.status_code == 401
    assert "expired" in resp.json()["message"].lower()


async def test_wrong_issuer_returns_401(client: AsyncClient, make_token) -> None:
    token = make_token(iss="https://attacker.example/auth/v1")
    resp = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


async def test_wrong_audience_returns_401(client: AsyncClient, make_token) -> None:
    token = make_token(aud="anon")
    resp = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


async def test_invalid_signature_returns_401(
    client: AsyncClient, make_token, other_rsa_private_key
) -> None:
    forged = make_token(signing_key=other_rsa_private_key)
    resp = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {forged}"})
    assert resp.status_code == 401


async def test_non_uuid_subject_returns_401(client: AsyncClient, make_token) -> None:
    token = make_token(user_id="not-a-uuid")
    resp = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_production_rejects_wildcard_cors() -> None:
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            FRONTEND_ORIGINS="*",
            SUPABASE_URL="https://example.supabase.co",
        )

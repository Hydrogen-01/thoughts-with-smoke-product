import json
from collections.abc import AsyncGenerator
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import httpx
import jwt
import pytest
import pytest_asyncio
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from jwt.algorithms import RSAAlgorithm
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import app.models  # noqa: F401 - register models on Base.metadata
from app.api.deps import get_db, get_token_verifier
from app.core.config import Settings
from app.core.security import JWKSCache, SupabaseTokenVerifier
from app.db.base import Base
from app.main import create_app

TEST_ISSUER = "https://example.supabase.co/auth/v1"
TEST_AUDIENCE = "authenticated"
TEST_KID = "test-rsa-key-1"

USER_A_ID = UUID("00000000-0000-0000-0000-000000000001")
USER_B_ID = UUID("00000000-0000-0000-0000-000000000002")


class StaticJWKSCache(JWKSCache):
    def __init__(self, jwk: dict[str, Any]) -> None:
        super().__init__(jwks_url="https://example.supabase.co/auth/v1/.well-known/jwks.json")
        self._static_jwk = jwk

    async def get_key(self, kid: str | None, *, force_refresh: bool = False) -> dict[str, Any]:
        if kid == self._static_jwk.get("kid"):
            return self._static_jwk
        return await super().get_key(kid, force_refresh=force_refresh)

    async def _refresh(self) -> None:
        self._keys_by_kid = {str(self._static_jwk["kid"]): self._static_jwk}


@pytest.fixture(scope="session")
def rsa_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_jwk = json.loads(RSAAlgorithm.to_jwk(private_key.public_key()))
    public_jwk["kid"] = TEST_KID
    public_jwk["use"] = "sig"
    public_jwk["alg"] = "RS256"
    return private_key, public_jwk


@pytest.fixture(scope="session")
def other_rsa_private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        APP_ENV="test",
        APP_NAME="Thoughts with Smoke Test API",
        FRONTEND_ORIGINS="http://localhost:5173",
        DATABASE_URL="sqlite+aiosqlite:///:memory:",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_JWT_ISSUER=TEST_ISSUER,
        SUPABASE_JWT_AUDIENCE=TEST_AUDIENCE,
    )


@pytest.fixture()
def make_token(rsa_keypair):
    private_key, _ = rsa_keypair

    def _factory(
        user_id: UUID | str = USER_A_ID,
        *,
        email: str = "elena@example.com",
        iss: str = TEST_ISSUER,
        aud: str = TEST_AUDIENCE,
        exp_delta: timedelta = timedelta(hours=1),
        kid: str = TEST_KID,
        signing_key: Any = None,
    ) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": str(user_id),
            "email": email,
            "role": "authenticated",
            "iss": iss,
            "aud": aud,
            "iat": int(now.timestamp()),
            "exp": int((now + exp_delta).timestamp()),
        }
        return jwt.encode(
            payload,
            signing_key or private_key,
            algorithm="RS256",
            headers={"kid": kid},
        )

    return _factory


@pytest.fixture()
def user_a_headers(make_token) -> dict[str, str]:
    token = make_token(USER_A_ID, email="elena@example.com")
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def user_b_headers(make_token) -> dict[str, str]:
    token = make_token(USER_B_ID, email="marcus@example.com")
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture()
async def client(test_settings: Settings, rsa_keypair) -> AsyncGenerator[AsyncClient, None]:
    _, public_jwk = rsa_keypair
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)

    @event.listens_for(engine.sync_engine, "connect")
    def _enable_sqlite_fks(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    verifier = SupabaseTokenVerifier(test_settings, jwks_cache=StaticJWKSCache(public_jwk))

    app = create_app(test_settings)
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_token_verifier] = lambda: verifier

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as async_client:
        yield async_client

    await engine.dispose()


def random_uuid() -> UUID:
    return uuid4()

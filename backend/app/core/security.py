import json
import logging
import time
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import httpx
import jwt
from jwt.algorithms import ECAlgorithm, OKPAlgorithm, RSAAlgorithm

from app.core.config import Settings
from app.core.errors import UnauthorizedAppError

logger = logging.getLogger(__name__)

ALLOWED_ASYMMETRIC_ALGORITHMS = ("RS256", "ES256", "EdDSA")


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    id: UUID
    email: str | None = None
    role: str | None = None


class JWKSCache:
    """Async TTL-cached JWKS fetcher supporting safe rotation via kid miss refresh."""

    def __init__(self, jwks_url: str, ttl_seconds: int = 3600) -> None:
        self._jwks_url = jwks_url
        self._ttl_seconds = ttl_seconds
        self._keys_by_kid: dict[str, dict[str, Any]] = {}
        self._fetched_at: float = 0.0

    def _is_expired(self) -> bool:
        return not self._keys_by_kid or (time.monotonic() - self._fetched_at) >= self._ttl_seconds

    async def get_key(self, kid: str | None, *, force_refresh: bool = False) -> dict[str, Any]:
        if force_refresh or self._is_expired() or (kid and kid not in self._keys_by_kid):
            await self._refresh()

        if kid:
            jwk = self._keys_by_kid.get(kid)
            if jwk is None:
                raise UnauthorizedAppError("Token signing key not found.")
            return jwk

        if len(self._keys_by_kid) == 1:
            return next(iter(self._keys_by_kid.values()))

        raise UnauthorizedAppError("Token header is missing key identifier (kid).")

    async def _refresh(self) -> None:
        if not self._jwks_url:
            raise UnauthorizedAppError("JWKS verification endpoint is not configured.")

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(self._jwks_url)
                response.raise_for_status()
                body = response.json()
        except Exception as exc:
            logger.warning("Failed to fetch JWKS metadata: %s", type(exc).__name__)
            raise UnauthorizedAppError("Unable to verify token signing keys.") from exc

        keys = body.get("keys")
        if not isinstance(keys, list) or not keys:
            raise UnauthorizedAppError("Invalid JWKS response.")

        parsed: dict[str, dict[str, Any]] = {}
        for idx, jwk in enumerate(keys):
            if isinstance(jwk, dict):
                key_id = jwk.get("kid") or f"default-{idx}"
                parsed[str(key_id)] = jwk

        self._keys_by_kid = parsed
        self._fetched_at = time.monotonic()


def _public_key_from_jwk(jwk: dict[str, Any]) -> Any:
    kty = jwk.get("kty")
    jwk_json = json.dumps(jwk)
    if kty == "RSA":
        return RSAAlgorithm.from_jwk(jwk_json)
    if kty == "EC":
        return ECAlgorithm.from_jwk(jwk_json)
    if kty == "OKP":
        return OKPAlgorithm.from_jwk(jwk_json)
    raise UnauthorizedAppError("Unsupported JWK key type.")


class SupabaseTokenVerifier:
    """Independently verifies Supabase Auth JWT signature, issuer, expiry, and audience."""

    def __init__(self, settings: Settings, jwks_cache: JWKSCache | None = None) -> None:
        self._settings = settings
        self._jwks_cache = jwks_cache or JWKSCache(
            jwks_url=settings.SUPABASE_JWKS_URL,
            ttl_seconds=settings.JWKS_CACHE_TTL_SECONDS,
        )

    async def verify_token(self, token: str) -> AuthenticatedUser:
        if not token or not isinstance(token, str):
            raise UnauthorizedAppError("Missing bearer token.")

        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise UnauthorizedAppError("Malformed access token.") from exc

        alg = header.get("alg")
        kid = header.get("kid")

        issuer = self._settings.SUPABASE_JWT_ISSUER or None
        audience = self._settings.SUPABASE_JWT_AUDIENCE or None
        options = {
            "require": ["sub", "exp"],
            "verify_signature": True,
            "verify_exp": True,
            "verify_aud": bool(audience),
            "verify_iss": bool(issuer),
        }

        try:
            if alg == "HS256":
                if not self._settings.SUPABASE_JWT_SECRET:
                    raise UnauthorizedAppError("Symmetric HS256 tokens are not enabled.")
                claims = jwt.decode(
                    token,
                    self._settings.SUPABASE_JWT_SECRET,
                    algorithms=["HS256"],
                    audience=audience,
                    issuer=issuer,
                    options=options,
                )
            elif alg in ALLOWED_ASYMMETRIC_ALGORITHMS:
                jwk = await self._jwks_cache.get_key(kid)
                public_key = _public_key_from_jwk(jwk)
                claims = jwt.decode(
                    token,
                    public_key,
                    algorithms=[alg],
                    audience=audience,
                    issuer=issuer,
                    options=options,
                )
            else:
                raise UnauthorizedAppError("Unsupported token signing algorithm.")
        except UnauthorizedAppError:
            raise
        except jwt.ExpiredSignatureError as exc:
            raise UnauthorizedAppError("Access token has expired.") from exc
        except jwt.InvalidAudienceError as exc:
            raise UnauthorizedAppError("Invalid token audience.") from exc
        except jwt.InvalidIssuerError as exc:
            raise UnauthorizedAppError("Invalid token issuer.") from exc
        except jwt.PyJWTError as exc:
            raise UnauthorizedAppError("Invalid access token.") from exc

        raw_sub = claims.get("sub")
        try:
            user_id = UUID(str(raw_sub))
        except (ValueError, TypeError) as exc:
            raise UnauthorizedAppError("Token subject is not a valid user UUID.") from exc

        return AuthenticatedUser(
            id=user_id,
            email=claims.get("email") if isinstance(claims.get("email"), str) else None,
            role=claims.get("role") if isinstance(claims.get("role"), str) else None,
        )

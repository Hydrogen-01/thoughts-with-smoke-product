from functools import lru_cache

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import UnauthorizedAppError
from app.core.security import AuthenticatedUser, SupabaseTokenVerifier
from app.db.session import get_db_session

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache(maxsize=1)
def get_token_verifier() -> SupabaseTokenVerifier:
    return SupabaseTokenVerifier(get_settings())


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    verifier: SupabaseTokenVerifier = Depends(get_token_verifier),
) -> AuthenticatedUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedAppError("Missing or invalid Authorization header.")
    return await verifier.verify_token(credentials.credentials)


DbSessionDep = AsyncSession
get_db = get_db_session

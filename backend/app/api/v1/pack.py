from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.security import AuthenticatedUser
from app.models.entities import UserPackState, utc_now
from app.schemas.pack import PACK_CAPACITY, PackStateResponse, PackStateUpdateRequest

router = APIRouter(prefix="/pack", tags=["pack"])


@router.get("", response_model=PackStateResponse)
async def get_pack_state(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PackStateResponse:
    row = await db.get(UserPackState, current_user.id)
    if row is None:
        return PackStateResponse(
            smoked_count=0,
            total_smoked=0,
            pack_capacity=PACK_CAPACITY,
            updated_at=None,
        )
    return PackStateResponse(
        smoked_count=row.smoked_count,
        total_smoked=row.total_smoked,
        pack_capacity=PACK_CAPACITY,
        updated_at=row.updated_at,
    )


@router.patch("", response_model=PackStateResponse)
async def update_pack_state(
    payload: PackStateUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PackStateResponse:
    row = await db.get(UserPackState, current_user.id)
    if row is None:
        row = UserPackState(
            owner_id=current_user.id,
            smoked_count=0,
            total_smoked=0,
            updated_at=utc_now(),
        )
        db.add(row)

    if payload.action == "ash":
        row.smoked_count = min(PACK_CAPACITY, row.smoked_count + 1)
        row.total_smoked += 1
    elif payload.action == "refill":
        row.smoked_count = 0
    else:
        if payload.smoked_count is not None:
            row.smoked_count = payload.smoked_count
        if payload.total_smoked is not None:
            row.total_smoked = payload.total_smoked

    row.updated_at = utc_now()
    await db.commit()
    await db.refresh(row)

    return PackStateResponse(
        smoked_count=row.smoked_count,
        total_smoked=row.total_smoked,
        pack_capacity=PACK_CAPACITY,
        updated_at=row.updated_at,
    )

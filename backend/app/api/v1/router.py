from fastapi import APIRouter

from app.api.v1 import categories, checklist, notes, pack, tags

api_v1_router = APIRouter()
api_v1_router.include_router(notes.router)
api_v1_router.include_router(categories.router)
api_v1_router.include_router(tags.router)
api_v1_router.include_router(checklist.router)
api_v1_router.include_router(pack.router)

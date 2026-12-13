from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.dbm.database import get_db_session
from backend.dbm.models.profile_repository import ProfileManager

router = APIRouter(prefix="/profile", tags=["Профиль"])
profile_manager = ProfileManager()

@router.get("/")
async def get_profile(user_id: int, session: AsyncSession = Depends(get_db_session)):
    profile = await profile_manager.get_profile(session=session, user_id=user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return {"status": "success", "data": profile}

@router.patch("/")
async def update_profile(user_id: int, data: dict, session: AsyncSession = Depends(get_db_session)):
    await profile_manager.update_profile(session=session, user_id=user_id, **data)
    return {"status": "success"}
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.dbm.database import get_db_session
from backend.dbm.models.profile_repository import ProfileManager
from backend.dbm.models.schemas import UserProfileFullUpdate, UnwantedIngredientsUpdate

router = APIRouter(prefix="/profile", tags=["Профиль и Справочники"])
profile_manager = ProfileManager()


@router.get("/")
async def get_user_profile(
    user_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    profile = await profile_manager.get_profile(session=session, user_id=user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return {"status": "success", "data": profile}


@router.patch("/")
async def update_user_profile(
    user_id: int,
    payload: UserProfileFullUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    updated = await profile_manager.update_profile(
        session=session,
        user_id=user_id,
        name=payload.name,
        birth_date=payload.birth_date,
        height=payload.height,
        weight=payload.weight,
        gender=payload.gender,
        avatar_url=payload.avatar_url,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return {"status": "success", "message": "Профиль обновлен"}


@router.put("/unwanted")
async def update_unwanted_ingredients(
    user_id: int,
    payload: UnwantedIngredientsUpdate,
    session: AsyncSession = Depends(get_db_session),
):
    await profile_manager.set_unwanted_ingredients(
        session=session,
        user_id=user_id,
        ingredient_ids=payload.ingredient_ids,
    )
    return {"status": "success", "message": "Список аллергенов сохранен"}


@router.get("/dictionaries")
async def get_dictionaries(
    session: AsyncSession = Depends(get_db_session),
):
    ingredients = await profile_manager.get_all_ingredients(session=session)
    tags = await profile_manager.get_all_tags(session=session)
    return {
        "status": "success",
        "data": {
            "ingredients": ingredients,
            "tags": tags,
        },
    }
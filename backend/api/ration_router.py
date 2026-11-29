from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.dbm.database import get_db_session
from backend.dbm.models.ration_repository import RationManager
from backend.core.Ration import RationService
from backend.dbm.models.schemas import (
    RationAddRequest,
    RationUpdateRequest,
    RationAutoGenerateRequest,
)

router = APIRouter(prefix="/ration", tags=["Конструктор Рациона"])
ration_manager = RationManager()
ration_service = RationService(ration_manager)


@router.get("/")
async def get_ration(
    user_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    data = await ration_service.get_full_ration(session=session, user_id=user_id)
    return {"status": "success", "data": data}


@router.post("/items")
async def add_ration_item(
    payload: RationAddRequest,
    session: AsyncSession = Depends(get_db_session),
):
    item_id = await ration_manager.add_ration_item(
        session=session,
        user_id=payload.user_id,
        dish_id=payload.dish_id,
        meal_type=payload.meal_type,
        day_number=payload.day_number,
        portion_grams=payload.portion_grams,
    )
    return {"status": "success", "item_id": item_id}


@router.patch("/items/{item_id}")
async def update_ration_item(
    item_id: int,
    payload: RationUpdateRequest,
    session: AsyncSession = Depends(get_db_session),
):
    updated = await ration_manager.update_ration_item(
        session=session,
        item_id=item_id,
        user_id=payload.user_id,
        portion_grams=payload.portion_grams,
        day_number=payload.day_number,
        meal_type=payload.meal_type,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Позиция рациона не найдена")
    return {"status": "success", "message": "Позиция обновлена"}


@router.delete("/items/{item_id}")
async def delete_ration_item(
    item_id: int,
    user_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    deleted = await ration_manager.delete_ration_item(
        session=session,
        item_id=item_id,
        user_id=user_id,
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="Позиция рациона не найдена")
    return {"status": "success", "message": "Блюдо удалено из рациона"}


@router.post("/auto-generate")
async def auto_generate_ration(
    payload: RationAutoGenerateRequest,
    session: AsyncSession = Depends(get_db_session),
):
    data = await ration_service.auto_generate_ration(
        session=session,
        user_id=payload.user_id,
        days_count=payload.days_count,
        meals=payload.meals,
    )
    return {"status": "success", "data": data}
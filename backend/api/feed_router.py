from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from backend.dbm.models.core_models import ReactionType
from backend.dbm.models.repository import DishManager
from backend.core.Feed import FeedService
from backend.core.Swipe import SwipeService
from backend.dbm.models.schemas import SwipeRequest, DishCreateRequest

from backend.dbm.database import get_db_session

db_manager = DishManager()
feed_service = FeedService(db_manager)
swipe_service = SwipeService(db_manager)

router = APIRouter(prefix="/feed", tags=["Лента Рекомендаций"])


#Эндпоинты

@router.get("/")
async def get_personal_feed(
    user_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    dishes = await feed_service.get_feed(session=session, user_id=user_id)

    return {
        "status": "success",
        "data": dishes,
    }


@router.post("/swipe")
async def process_swipe(
    request_data: SwipeRequest, 
    session: AsyncSession = Depends(get_db_session)
):
    """
    Эндпоинт для обработки свайпа (лайк/дизлайк/избранное).
    Запрос с телефона: POST /feed/swipe
    Тело (JSON): {"user_id": 1, "dish_id": 5, "reaction": "like"}
    """
    await swipe_service.handle_new_swipe(
        session=session, 
        user_id=request_data.user_id, 
        dish_id=request_data.dish_id, 
        reaction=request_data.reaction
    )
    
    return {
        "status": "success", 
        "message": "Реакция успешно учтена"
    }

@router.get("/favorites")
async def get_favorites(
    user_id: int,
    session: AsyncSession = Depends(get_db_session),
):
    favorites = await db_manager.get_user_favorites(session=session, user_id=user_id)
    return {"status": "success", "data": favorites}


@router.post("/dish")
async def create_custom_dish(
    payload: DishCreateRequest,
    session: AsyncSession = Depends(get_db_session),
):
    dish_id = await db_manager.create_dish(
        session=session,
        author_id=payload.author_id,
        name=payload.name,
        description=payload.description,
        price=payload.price,
        calories=payload.calories,
        proteins=payload.proteins,
        fats=payload.fats,
        carbs=payload.carbs,
        cooking_time=payload.cooking_time,
        difficulty=payload.difficulty,
        equipment=payload.equipment,
        is_public=payload.is_public,
        tag_ids=payload.tag_ids,
        ingredients=[item.model_dump() for item in payload.ingredients],
        image_urls=payload.image_urls,
        steps=[step.model_dump() for step in payload.steps],
    )
    return {"status": "success", "dish_id": dish_id}
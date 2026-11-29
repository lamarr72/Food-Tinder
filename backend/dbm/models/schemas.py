from typing import Optional

from pydantic import BaseModel, ConfigDict, RootModel, Field, EmailStr
from datetime import date
from backend.dbm.models.core_models import ReactionType

from backend.dbm.models.core_models import MealType

class TagSchema(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class DishImageSchema(BaseModel):
    id: int
    image_url: str

    model_config = ConfigDict(from_attributes=True)


class RecipeStepSchema(BaseModel):
    step_number: int
    description: str
    image_url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class DishIngredientSchema(BaseModel):
    id: int
    name: str
    quantity: float
    unit: str


class DishesSchema(BaseModel):
    id: int
    name: str
    description: str | None = None
    price: int | None = None
    calories: int | None = None
    proteins: float | None = None
    fats: float | None = None
    carbs: float | None = None
    cooking_time: int = 0
    difficulty: int = 1
    equipment: str | None = None
    rating: float = 0.0

    tags: list[TagSchema] = []
    images: list[DishImageSchema] = []
    steps: list[RecipeStepSchema] = []
    ingredients: list[DishIngredientSchema] = []

    model_config = ConfigDict(from_attributes=True)


class UserVectorSchema(RootModel[dict[str, float]]):
    pass


# СХЕМЫ АВТОРИЗАЦИИ

class GuestSchema(BaseModel):
    """
    Схема для первого входа гостя по ID устройства
    """

    session_id: str = Field(..., min_length=10, description="Session id")


class UserRegisterSchema(BaseModel):
    """Схема регистрации (привязка почты к гостевому профилю)"""

    email: EmailStr = Field(..., min_length=1, max_length=50, description="Email address")
    password: str = Field(..., min_length=6, max_length=20, description="Password of user")
    session_id: str = Field(..., min_length=10, max_length=50, description="Session id")


class UserLoginSchema(BaseModel):
    """
    Схема для обычного входа по почте и паролю
    """

    email: EmailStr
    password: str


# СХЕМЫ ПРОФИЛЯ

class UserProfileUpdateSchema(BaseModel):
    """
    Схема для редактирования профиля.
    Все поля Optional (необязательные), чтобы фронтенд мог прислать, к примеру,
    только измененный вес, не отправляя заново имя и рост.
    """

    name: Optional[str] = Field(None, max_length=50)
    birth_date: Optional[date] = Field(None, description="Birth date")
    height: Optional[int] = Field(None, description="Height of the user", ge=100, le=250)
    weight: Optional[float] = Field(None, description="Weight of the user", ge=30.0, le=300.0)


class UserProfileResponse(BaseModel):
    """
    Схема для отдачи профиля на фронтенд
    """
    id: int
    email: Optional[EmailStr]
    session_id: Optional[str]
    name: Optional[str]
    birth_date: Optional[date]
    height: Optional[int]
    weight: Optional[float]

    model_config = ConfigDict(from_attributes=True)


class SwipeRequest(BaseModel):
    """
    Схема для POST-запроса.
    Если фронтенд пришлет reaction="super_like", FastAPI автоматически
    выдаст ошибку 422, так как такого значения нет в ReactionType.
    """
    user_id: int
    dish_id: int
    reaction: ReactionType


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --- ДОПОЛНИТЕЛЬНЫЕ СХЕМЫ ДЛЯ ПОЛНОГО API ---

class UnwantedIngredientsUpdate(BaseModel):
    ingredient_ids: list[int]


class UserProfileFullUpdate(UserProfileUpdateSchema):
    gender: Optional[str] = Field(None, max_length=20)
    avatar_url: Optional[str] = Field(None, max_length=255)


class RationAddRequest(BaseModel):
    user_id: int
    dish_id: int
    meal_type: MealType
    day_number: int = Field(1, ge=1, le=14)
    portion_grams: int = Field(100, ge=10, le=2000)


class RationUpdateRequest(BaseModel):
    user_id: int
    portion_grams: Optional[int] = Field(None, ge=10, le=2000)
    day_number: Optional[int] = Field(None, ge=1, le=14)
    meal_type: Optional[MealType] = None


class RationAutoGenerateRequest(BaseModel):
    user_id: int
    days_count: int = Field(3, ge=1, le=14)
    meals: Optional[list[MealType]] = None


class DishIngredientCreate(BaseModel):
    ingredient_id: int
    quantity: float = Field(..., gt=0)
    unit: str = Field("г", max_length=20)


class RecipeStepCreate(BaseModel):
    step_number: int = Field(..., ge=1)
    description: str = Field(..., min_length=1)
    image_url: Optional[str] = None


class DishCreateRequest(BaseModel):
    author_id: int
    name: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)
    calories: Optional[int] = Field(None, ge=0)
    proteins: Optional[float] = Field(None, ge=0)
    fats: Optional[float] = Field(None, ge=0)
    carbs: Optional[float] = Field(None, ge=0)
    cooking_time: int = Field(15, ge=0)
    difficulty: int = Field(1, ge=1, le=5)
    equipment: Optional[str] = None
    is_public: bool = True
    tag_ids: list[int] = []
    ingredients: list[DishIngredientCreate] = []
    image_urls: list[str] = []
    steps: list[RecipeStepCreate] = []
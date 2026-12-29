from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Literal, Optional, List
from datetime import date, datetime


# ── Items ────────────────────────────────────────────────────
class ItemBase(BaseModel):
    name: str
    type: str
    finished_date: Optional[date] = None
    rating: Optional[int] = None
    notes: Optional[str] = None
    cover_url: Optional[str] = None
    status: Optional[str] = "completed"

class ItemCreate(ItemBase):
    rating: Optional[int] = Field(None, ge=0, le=10)

class ItemUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    finished_date: Optional[date] = None
    rating: Optional[int] = Field(None, ge=0, le=10)
    notes: Optional[str] = None
    cover_url: Optional[str] = None
    status: Optional[str] = None

class Item(ItemBase):
    id: int
    user_id: int
    is_hidden: bool = False
    model_config = ConfigDict(from_attributes=True)


# ── Suggestions ──────────────────────────────────────────────
class SuggestionBase(BaseModel):
    title: str
    type: str
    description: Optional[str] = None

class SuggestionCreate(SuggestionBase):
    pass

class Suggestion(SuggestionBase):
    id: int
    user_id: int
    model_config = ConfigDict(from_attributes=True)


# ── Auth / Users ─────────────────────────────────────────────
class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    password: str

    @field_validator("password")
    @classmethod
    def password_min_length(cls, v):
        if len(v) < 4:
            raise ValueError("Password must be at least 4 characters")
        return v

class User(UserBase):
    id: int
    is_admin: bool
    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    access_token: str
    token_type: str


# ── Songs ────────────────────────────────────────────────────
class SongBase(BaseModel):
    title: str
    artist: str
    cover_url: Optional[str] = None
    link: Optional[str] = None
    year: Optional[int] = None
    rank: Optional[int] = None
    list_type: str

class SongCreate(SongBase):
    pass

class Song(SongBase):
    id: int
    user_id: int
    model_config = ConfigDict(from_attributes=True)


# ── Profile ──────────────────────────────────────────────────
class ProfileBase(BaseModel):
    name: Optional[str] = None
    title: Optional[str] = None
    handle: Optional[str] = None
    status: Optional[str] = None
    avatar_url: Optional[str] = None
    github_url: Optional[str] = None

class ProfileCreate(ProfileBase):
    pass

class Profile(ProfileBase):
    id: int
    user_id: int
    hidden_categories: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# ── Friendships ──────────────────────────────────────────────
class FriendshipOut(BaseModel):
    id: int
    requester_id: int
    addressee_id: int
    status: str
    created_at: datetime
    # enriched fields added in router
    username: Optional[str] = None
    avatar_url: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# ── Messages ─────────────────────────────────────────────────
class MessageCreate(BaseModel):
    receiver_id: int
    content: str

class MessageOut(BaseModel):
    id: int
    sender_id: int
    receiver_id: int
    content: str
    is_read: bool
    created_at: datetime
    sender_username: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# ── Activity Feed ─────────────────────────────────────────────
class ActivityOut(BaseModel):
    id: int
    user_id: int
    username: Optional[str] = None
    avatar_url: Optional[str] = None
    action_type: str
    item_name: str
    item_type: str
    item_cover: Optional[str] = None
    rating: Optional[int] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ── Public profile ───────────────────────────────────────────
class PublicProfile(BaseModel):
    user_id: int
    username: str
    name: Optional[str] = None
    avatar_url: Optional[str] = None
    title: Optional[str] = None
    handle: Optional[str] = None
    is_private: bool = False
    items: Optional[List[Item]] = None
    model_config = ConfigDict(from_attributes=True)


# ── Diary ────────────────────────────────────────────────────
Paper = Literal["lined", "grid", "dots", "blank"]
MAX_CONTENT = 200_000
MAX_DRAWING = 6_000_000  # ~4.5 МБ картинки в base64


def _check_drawing(value: Optional[str]) -> Optional[str]:
    if value and not value.startswith(("data:image/png;base64,", "data:image/webp;base64,")):
        raise ValueError("Drawing must be a PNG or WebP data URL")
    return value


class DiaryPageUpdate(BaseModel):
    content: Optional[str] = Field(None, max_length=MAX_CONTENT)
    font: Optional[str] = Field(None, max_length=60)
    text_color: Optional[str] = Field(None, max_length=20)
    drawing_data: Optional[str] = Field(None, max_length=MAX_DRAWING)
    title: Optional[str] = Field(None, max_length=120)
    mood: Optional[str] = Field(None, max_length=20)
    paper: Optional[Paper] = None
    entry_date: Optional[date] = None

    _drawing = field_validator("drawing_data")(_check_drawing)


class DiaryPageCreate(DiaryPageUpdate):
    after_id: Optional[int] = None  # вставить сразу после этого листа


class DiaryPage(BaseModel):
    id: int
    user_id: int
    page_number: int
    content: Optional[str] = None
    font: str
    text_color: str
    drawing_data: Optional[str] = None
    title: Optional[str] = None
    mood: Optional[str] = None
    paper: str
    entry_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

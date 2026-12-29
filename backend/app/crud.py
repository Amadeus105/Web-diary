from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from . import models, schemas


def get_items(db: Session, user_id: int, type: str = None, limit: int = None, status: str = None):
    query = db.query(models.Item).filter(models.Item.user_id == user_id)
    if type:
        query = query.filter(models.Item.type == type)
    if status:
        query = query.filter(models.Item.status == status)
    query = query.order_by(models.Item.id.desc())
    if limit:
        query = query.limit(limit)
    return query.all()


def create_item(db: Session, item: schemas.ItemCreate, user_id: int):
    db_item = models.Item(**item.model_dump(), user_id=user_id)
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    return db_item


def delete_item(db: Session, item_id: int, user_id: int):
    item = db.query(models.Item).filter(
        models.Item.id == item_id,
        models.Item.user_id == user_id
    ).first()
    if not item:
        return None
    db.delete(item)
    db.commit()
    return item


def update_item(db: Session, item_id: int, item_data: schemas.ItemUpdate, user_id: int):
    item = db.query(models.Item).filter(
        models.Item.id == item_id,
        models.Item.user_id == user_id
    ).first()
    if not item:
        return None
    # Only update fields that were explicitly provided (not None)
    update_data = item_data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


def get_suggestions(db: Session, user_id: int):
    return db.query(models.Suggestion).filter(models.Suggestion.user_id == user_id).all()


def create_suggestion(db: Session, suggestion: schemas.SuggestionCreate, user_id: int):
    db_suggestion = models.Suggestion(**suggestion.model_dump(), user_id=user_id)
    db.add(db_suggestion)
    db.commit()
    db.refresh(db_suggestion)
    return db_suggestion

def get_songs(db: Session, user_id: int, list_type: str, year: int = None):
    query = db.query(models.Song).filter(
        models.Song.user_id == user_id,
        models.Song.list_type == list_type
    )
    if year:
        query = query.filter(models.Song.year == year)
    return query.order_by(models.Song.rank).all()

def create_song(db: Session, song: schemas.SongCreate, user_id: int):
    db_song = models.Song(**song.model_dump(), user_id=user_id)
    db.add(db_song)
    db.commit()
    db.refresh(db_song)
    return db_song

def delete_song(db: Session, song_id: int, user_id: int):
    song = db.query(models.Song).filter(
        models.Song.id == song_id,
        models.Song.user_id == user_id
    ).first()
    if not song:
        return None
    db.delete(song)
    db.commit()
    return song

def get_profile(db: Session, user_id: int):
    return db.query(models.UserProfile).filter(
        models.UserProfile.user_id == user_id
    ).first()

def get_or_create_profile(db: Session, user_id: int):
    profile = get_profile(db, user_id)
    if not profile:
        profile = models.UserProfile(user_id=user_id)
        db.add(profile)
        db.flush()
    return profile

def upsert_profile(db: Session, user_id: int, profile_data: schemas.ProfileCreate):
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == user_id
    ).first()
    if profile:
        for key, value in profile_data.model_dump().items():
            setattr(profile, key, value)
    else:
        profile = models.UserProfile(**profile_data.model_dump(), user_id=user_id)
        db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile

def get_diary_pages(db: Session, user_id: int):
    return db.query(models.DiaryPage).filter(
        models.DiaryPage.user_id == user_id
    ).order_by(models.DiaryPage.page_number).all()


# Колонки NOT NULL: null в запросе означает «не менять»
_DIARY_REQUIRED = {"font", "text_color", "paper"}


def _diary_values(data: schemas.DiaryPageUpdate) -> dict:
    values = data.model_dump(exclude_unset=True, exclude={"after_id"})
    return {k: v for k, v in values.items() if v is not None or k not in _DIARY_REQUIRED}


def _get_diary_page(db: Session, page_id: int, user_id: int):
    return db.query(models.DiaryPage).filter(
        models.DiaryPage.id == page_id,
        models.DiaryPage.user_id == user_id
    ).first()


def _shift_diary_pages(db: Session, user_id: int, after_number: int, delta: int):
    db.query(models.DiaryPage).filter(
        models.DiaryPage.user_id == user_id,
        models.DiaryPage.page_number > after_number
    ).update(
        # updated_at задан явно, иначе сдвиг номеров выглядел бы как правка записи
        {"page_number": models.DiaryPage.page_number + delta,
         "updated_at": models.DiaryPage.updated_at},
        synchronize_session=False,
    )


def create_diary_page(db: Session, user_id: int, page: schemas.DiaryPageCreate):
    if page.after_id is not None:
        previous = _get_diary_page(db, page.after_id, user_id)
        if not previous:
            return None
        number = previous.page_number + 1
        _shift_diary_pages(db, user_id, previous.page_number, 1)
    else:
        last = db.query(func.max(models.DiaryPage.page_number)).filter(
            models.DiaryPage.user_id == user_id
        ).scalar()
        number = (last or 0) + 1

    db_page = models.DiaryPage(**_diary_values(page), user_id=user_id, page_number=number)
    db.add(db_page)
    db.commit()
    db.refresh(db_page)
    return db_page


def update_diary_page(db: Session, page_id: int, user_id: int, page_data: schemas.DiaryPageUpdate):
    page = _get_diary_page(db, page_id, user_id)
    if not page:
        return None
    for key, value in _diary_values(page_data).items():
        setattr(page, key, value)
    db.commit()
    db.refresh(page)
    return page


def delete_diary_page(db: Session, page_id: int, user_id: int):
    page = _get_diary_page(db, page_id, user_id)
    if not page:
        return None
    number = page.page_number
    db.delete(page)
    db.flush()
    _shift_diary_pages(db, user_id, number, -1)
    db.commit()
    return page


def delete_user(db: Session, user: models.User):
    """Удаляет пользователя вместе со всем, что на него ссылается."""
    uid = user.id
    own_activity = db.query(models.ActivityFeed.id).filter(models.ActivityFeed.user_id == uid)
    delete = lambda model, *where: db.query(model).filter(*where).delete(synchronize_session=False)

    delete(models.ActivityComment, or_(
        models.ActivityComment.user_id == uid,
        models.ActivityComment.activity_id.in_(own_activity),
    ))
    delete(models.Message, or_(models.Message.sender_id == uid, models.Message.receiver_id == uid))
    delete(models.Friendship, or_(models.Friendship.requester_id == uid, models.Friendship.addressee_id == uid))
    for model in (models.ActivityFeed, models.UserWish, models.DiaryPage, models.Item,
                  models.Suggestion, models.Song, models.UserProfile):
        delete(model, model.user_id == uid)
    delete(models.User, models.User.id == uid)
    db.commit()

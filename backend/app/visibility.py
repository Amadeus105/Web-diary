"""Кто что может видеть в чужом профиле и ленте."""
import json

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from . import models


def are_friends(db: Session, a_id: int, b_id: int) -> bool:
    return db.query(models.Friendship.id).filter(
        or_(
            and_(models.Friendship.requester_id == a_id, models.Friendship.addressee_id == b_id),
            and_(models.Friendship.requester_id == b_id, models.Friendship.addressee_id == a_id),
        ),
        models.Friendship.status == "accepted",
    ).first() is not None


def can_view_profile(db: Session, viewer: models.User, owner: models.User) -> bool:
    return (
        viewer.id == owner.id
        or not owner.is_private
        or are_friends(db, viewer.id, owner.id)
    )


def hidden_categories(profile: models.UserProfile | None) -> list[str]:
    if not profile or not profile.hidden_categories:
        return []
    try:
        value = json.loads(profile.hidden_categories)
    except ValueError:
        return []
    return value if isinstance(value, list) else []


def visible_activities(db: Session, activities: list[models.ActivityFeed], viewer_id: int):
    """Убирает из ленты скрытые записи и категории (свои записи видны всегда)."""
    owner_ids = {a.user_id for a in activities if a.user_id != viewer_id}
    if not owner_ids:
        return activities

    hidden_items = {
        (row.user_id, row.name, row.type)
        for row in db.query(models.Item.user_id, models.Item.name, models.Item.type).filter(
            models.Item.user_id.in_(owner_ids), models.Item.is_hidden.is_(True)
        )
    }
    hidden_cats = {
        p.user_id: set(hidden_categories(p))
        for p in db.query(models.UserProfile).filter(models.UserProfile.user_id.in_(owner_ids))
    }
    return [
        a for a in activities
        if a.user_id == viewer_id
        or (
            (a.user_id, a.item_name, a.item_type) not in hidden_items
            and a.item_type not in hidden_cats.get(a.user_id, set())
        )
    ]

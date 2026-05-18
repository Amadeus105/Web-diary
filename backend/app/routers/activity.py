from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models
from ..auth_utils import get_db, get_current_user

router = APIRouter(prefix="/activity", tags=["activity"])


def _serialize_activity(a: models.ActivityFeed, comment_count: int = 0) -> dict:
    profile = a.owner.profile
    return {
        "id": a.id,
        "user_id": a.user_id,
        "username": a.owner.username,
        "avatar_url": profile.avatar_url if profile else None,
        "action_type": a.action_type,
        "item_name": a.item_name,
        "item_type": a.item_type,
        "item_cover": a.item_cover,
        "rating": a.rating,
        "created_at": a.created_at,
        "comment_count": comment_count,
    }


# ── Get a user's own activity feed ───────────────────────────
@router.get("/user/{user_id}")
def get_user_activity(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    activities = (
        db.query(models.ActivityFeed)
        .filter(models.ActivityFeed.user_id == user_id)
        .order_by(models.ActivityFeed.created_at.desc())
        .limit(5)
        .all()
    )
    return [
        _serialize_activity(a, len(a.comments))
        for a in activities
    ]


# ── Get comments for an activity ─────────────────────────────
@router.get("/{activity_id}/comments")
def get_comments(
    activity_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    comments = (
        db.query(models.ActivityComment)
        .filter(models.ActivityComment.activity_id == activity_id)
        .order_by(models.ActivityComment.created_at.asc())
        .all()
    )
    result = []
    for c in comments:
        profile = c.author.profile
        result.append({
            "id": c.id,
            "user_id": c.user_id,
            "username": c.author.username,
            "avatar_url": profile.avatar_url if profile else None,
            "content": c.content,
            "created_at": c.created_at,
        })
    return result


# ── Add comment ───────────────────────────────────────────────
@router.post("/{activity_id}/comment")
def add_comment(
    activity_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    activity = db.query(models.ActivityFeed).filter(
        models.ActivityFeed.id == activity_id
    ).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")

    content = payload.get("content", "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Comment cannot be empty")

    comment = models.ActivityComment(
        activity_id=activity_id,
        user_id=current_user.id,
        content=content,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)

    profile = current_user.profile
    return {
        "id": comment.id,
        "user_id": comment.user_id,
        "username": current_user.username,
        "avatar_url": profile.avatar_url if profile else None,
        "content": comment.content,
        "created_at": comment.created_at,
    }


# ── Delete comment (own only) ─────────────────────────────────
@router.delete("/comment/{comment_id}")
def delete_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    comment = db.query(models.ActivityComment).filter(
        models.ActivityComment.id == comment_id,
        models.ActivityComment.user_id == current_user.id
    ).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    db.delete(comment)
    db.commit()
    return {"message": "Deleted"}

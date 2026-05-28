from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models
from ..auth_utils import get_db, get_current_user

router = APIRouter(prefix="/wishes", tags=["wishes"])


@router.get("/")
def get_wishes(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    wishes = (
        db.query(models.UserWish)
        .order_by(models.UserWish.upvotes.desc(), models.UserWish.created_at.desc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": w.id,
            "user_id": w.user_id,
            "username": w.author.username,
            "content": w.content,
            "upvotes": w.upvotes,
            "created_at": w.created_at,
        }
        for w in wishes
    ]


@router.post("/")
def create_wish(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    content = payload.get("content", "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Content required")
    if len(content) > 200:
        raise HTTPException(status_code=400, detail="Max 200 characters")

    w = models.UserWish(user_id=current_user.id, content=content)
    db.add(w)
    db.commit()
    db.refresh(w)
    return {
        "id": w.id,
        "user_id": w.user_id,
        "username": current_user.username,
        "content": w.content,
        "upvotes": w.upvotes,
        "created_at": w.created_at,
    }


@router.post("/{wish_id}/upvote")
def upvote_wish(
    wish_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    w = db.query(models.UserWish).filter(models.UserWish.id == wish_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wish not found")
    if w.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot upvote own wish")
    w.upvotes += 1
    db.commit()
    return {"upvotes": w.upvotes}


@router.delete("/{wish_id}")
def delete_wish(
    wish_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    w = db.query(models.UserWish).filter(models.UserWish.id == wish_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Not found")
    if w.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not allowed")
    db.delete(w)
    db.commit()
    return {"message": "Deleted"}

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import crud, schemas, models
from ..auth_utils import get_db, get_current_user

router = APIRouter(prefix="/diary", tags=["diary"])


@router.get("/", response_model=list[schemas.DiaryPage])
def list_pages(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    return crud.get_diary_pages(db, user_id=current_user.id)


@router.post("/", response_model=schemas.DiaryPage)
def add_page(
    page: Optional[schemas.DiaryPageCreate] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Новый лист в конце дневника или сразу после листа ``after_id``."""
    created = crud.create_diary_page(db, current_user.id, page or schemas.DiaryPageCreate())
    if not created:
        raise HTTPException(status_code=404, detail="Page not found")
    return created


@router.put("/{page_id}", response_model=schemas.DiaryPage)
def edit_page(
    page_id: int,
    page: schemas.DiaryPageUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    updated = crud.update_diary_page(db, page_id, current_user.id, page)
    if not updated:
        raise HTTPException(status_code=404, detail="Page not found")
    return updated


@router.delete("/{page_id}")
def remove_page(
    page_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if not crud.delete_diary_page(db, page_id, current_user.id):
        raise HTTPException(status_code=404, detail="Page not found")
    return {"message": "Deleted"}

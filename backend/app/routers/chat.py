import json
from typing import Dict, Set

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from .. import database, models
from ..auth_utils import get_current_user, get_db, verify_token

router = APIRouter(prefix="/chat", tags=["chat"])

HISTORY_LIMIT = 100
MAX_MESSAGE_LENGTH = 4000


# ── In-memory connection manager ────────────────────────────
class ConnectionManager:
    """Держит все открытые вкладки пользователя, а не только последнюю."""

    def __init__(self):
        self.active: Dict[int, Set[WebSocket]] = {}

    async def connect(self, user_id: int, ws: WebSocket):
        await ws.accept()
        self.active.setdefault(user_id, set()).add(ws)

    def disconnect(self, user_id: int, ws: WebSocket):
        sockets = self.active.get(user_id)
        if not sockets:
            return
        sockets.discard(ws)
        if not sockets:
            del self.active[user_id]

    async def send_to(self, user_id: int, data: dict):
        for ws in list(self.active.get(user_id, ())):
            try:
                await ws.send_text(json.dumps(data))
            except Exception:
                self.disconnect(user_id, ws)


manager = ConnectionManager()


# Сессия БД открывается на одну операцию. Если держать её всё время, пока
# открыт чат, десяток-другой собеседников займёт весь пул соединений.
def _authenticate(token: str):
    with database.SessionLocal() as db:
        user = verify_token(token, db)
        return (user.id, user.username) if user else None


def _save_message(sender_id: int, sender_username: str, receiver_id: int, content: str):
    with database.SessionLocal() as db:
        if not db.get(models.User, receiver_id):
            return None
        msg = models.Message(sender_id=sender_id, receiver_id=receiver_id, content=content)
        db.add(msg)
        db.commit()
        db.refresh(msg)
        return {
            "id": msg.id,
            "sender_id": sender_id,
            "sender_username": sender_username,
            "receiver_id": receiver_id,
            "content": content,
            "created_at": msg.created_at.isoformat(),
            "is_read": False,
        }


def _parse(raw: str):
    """Возвращает (receiver_id, content) или None, если сообщение некорректно."""
    try:
        data = json.loads(raw)
        receiver_id = int(data["receiver_id"])
        content = str(data["content"]).strip()
    except (ValueError, KeyError, TypeError):
        return None
    if not content or len(content) > MAX_MESSAGE_LENGTH:
        return None
    return receiver_id, content


# ── WebSocket endpoint ───────────────────────────────────────
@router.websocket("/ws/{token}")
async def websocket_endpoint(websocket: WebSocket, token: str):
    # Authenticate via token in URL (headers not available in WS)
    user = await run_in_threadpool(_authenticate, token)
    if not user:
        await websocket.close(code=4001)
        return
    user_id, username = user

    await manager.connect(user_id, websocket)
    try:
        while True:
            parsed = _parse(await websocket.receive_text())
            if not parsed:
                continue
            receiver_id, content = parsed
            payload = await run_in_threadpool(_save_message, user_id, username, receiver_id, content)
            if not payload:
                continue
            await manager.send_to(receiver_id, payload)
            if receiver_id != user_id:
                await manager.send_to(user_id, payload)
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(user_id, websocket)


def _between(a_id: int, b_id: int):
    return or_(
        and_(models.Message.sender_id == a_id, models.Message.receiver_id == b_id),
        and_(models.Message.sender_id == b_id, models.Message.receiver_id == a_id),
    )


def _mark_read(db: Session, reader_id: int, sender_id: int):
    db.query(models.Message).filter(
        models.Message.sender_id == sender_id,
        models.Message.receiver_id == reader_id,
        models.Message.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()


# ── REST: message history between two users ──────────────────
@router.get("/history/{other_user_id}")
def get_history(
    other_user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _mark_read(db, current_user.id, other_user_id)
    # Берём последние сообщения, а отдаём в хронологическом порядке
    messages = (
        db.query(models.Message)
        .filter(_between(current_user.id, other_user_id))
        .order_by(models.Message.id.desc())
        .limit(HISTORY_LIMIT)
        .all()
    )[::-1]

    return [
        {
            "id": m.id,
            "sender_id": m.sender_id,
            "sender_username": m.sender.username,
            "receiver_id": m.receiver_id,
            "content": m.content,
            "is_read": m.is_read,
            "created_at": m.created_at.isoformat(),
        }
        for m in messages
    ]


# ── REST: mark a conversation as read ────────────────────────
@router.post("/read/{other_user_id}")
def mark_read(
    other_user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    _mark_read(db, current_user.id, other_user_id)
    return {"message": "ok"}


# ── REST: unread count ───────────────────────────────────────
@router.get("/unread")
def unread_count(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    count = db.query(models.Message).filter(
        models.Message.receiver_id == current_user.id,
        models.Message.is_read.is_(False)
    ).count()
    return {"unread": count}


# ── REST: list conversations ─────────────────────────────────
@router.get("/conversations")
def list_conversations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Return the last message per conversation partner."""
    sent = db.query(models.Message.receiver_id.label("partner_id")).filter(
        models.Message.sender_id == current_user.id
    )
    received = db.query(models.Message.sender_id.label("partner_id")).filter(
        models.Message.receiver_id == current_user.id
    )
    partner_ids = {r.partner_id for r in sent.union(received).all()}

    result = []
    for pid in partner_ids:
        partner = db.get(models.User, pid)
        if not partner:
            continue
        last_msg = (
            db.query(models.Message)
            .filter(_between(current_user.id, pid))
            .order_by(models.Message.id.desc())
            .first()
        )
        unread = db.query(models.Message).filter(
            models.Message.sender_id == pid,
            models.Message.receiver_id == current_user.id,
            models.Message.is_read.is_(False)
        ).count()
        result.append({
            "partner_id": pid,
            "partner_username": partner.username,
            "partner_avatar": partner.profile.avatar_url if partner.profile else None,
            "last_message": last_msg.content if last_msg else "",
            "last_time": last_msg.created_at.isoformat() if last_msg else None,
            "unread": unread,
        })

    result.sort(key=lambda x: x["last_time"] or "", reverse=True)
    return result

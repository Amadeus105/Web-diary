from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routers import items, suggestions, auth, admin, catalog, music, profile, friends, chat, stats, activity, wishes

try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"Warning: create_all failed: {e}")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(items.router)
app.include_router(suggestions.router)
app.include_router(admin.router)
app.include_router(catalog.router)
app.include_router(music.router)
app.include_router(profile.router)
app.include_router(friends.router)
app.include_router(chat.router)
app.include_router(stats.router)
app.include_router(activity.router)
app.include_router(wishes.router)
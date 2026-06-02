from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from .database import engine, Base
from .routers import items, suggestions, auth, admin, catalog, music, profile, friends, chat, stats, activity, wishes
from .limiter import limiter

Base.metadata.create_all(bind=engine)

app = FastAPI()

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["*"],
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



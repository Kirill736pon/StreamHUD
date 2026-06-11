from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import LoginRequest, LoginResponse
from app.models_db import User
from app.database import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Simple session store (username -> session active)
active_sessions: set[str] = set()


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(
            User.username == request.username,
            User.password == request.password,
        )
    )
    user = result.scalar_one_or_none()

    if not user:
        return LoginResponse(success=False, message="Неверный логин или пароль")

    active_sessions.add(user.username)
    return LoginResponse(success=True, username=user.username)


@router.post("/logout")
def logout():
    active_sessions.clear()
    return {"success": True}


@router.get("/me")
def get_current_user():
    if not active_sessions:
        return {"authenticated": False}
    return {"authenticated": True, "username": list(active_sessions)[0]}
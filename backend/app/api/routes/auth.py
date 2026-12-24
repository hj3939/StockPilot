import hashlib
from datetime import datetime, timezone
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession
from app.core.security import create_session, normalize_email, revoke_session, verify_password
from app.core.settings import settings
from app.db.models import Session, User
from app.db.session import get_db


router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str
    password: str


def require_csrf(request: Request) -> None:
    csrf_cookie = request.cookies.get("stockpilot_csrf")
    csrf_header = request.headers.get("x-csrf-token")
    if not csrf_cookie or not csrf_header or not secrets.compare_digest(csrf_cookie, csrf_header):
        raise HTTPException(status_code=403, detail="CSRF validation failed")


def get_current_user(request: Request, db: DbSession = Depends(get_db)) -> User:
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Sign-in required")
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    session = db.scalar(select(Session).where(Session.token_hash == token_hash))
    if not session or session.revoked_at or session.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user = db.scalar(select(User).where(User.id == session.user_id, User.active.is_(True)))
    if not user:
        raise HTTPException(status_code=401, detail="Sign-in required")
    return user


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response, db: DbSession = Depends(get_db)):
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") != settings.frontend_origin.rstrip("/"):
        raise HTTPException(status_code=403, detail="Invalid origin")
    user = db.scalar(select(User).where(User.email == normalize_email(payload.email), User.active.is_(True)))
    if not user or not verify_password(user.password_hash, payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token, _expires = create_session(db, user.id)
    csrf = secrets.token_urlsafe(32)
    response.set_cookie(
        settings.session_cookie_name,
        token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    response.set_cookie("stockpilot_csrf", csrf, httponly=False, secure=settings.cookie_secure, samesite="lax")
    return {"id": user.id, "email": user.email}


@router.post("/logout")
def logout(request: Request, response: Response, db: DbSession = Depends(get_db), _: None = Depends(require_csrf)):
    token = request.cookies.get(settings.session_cookie_name)
    if token:
        revoke_session(db, token)
    response.delete_cookie(settings.session_cookie_name, path="/", secure=settings.cookie_secure, samesite="lax")
    response.delete_cookie("stockpilot_csrf", path="/", secure=settings.cookie_secure, samesite="lax", httponly=False)
    return {"logged_out": True}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email}


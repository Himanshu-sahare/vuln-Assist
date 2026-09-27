"""
auth.py
-------
Email + password authentication using JWT (JSON Web Tokens).

Flow in plain English:
1. Register / Login  -> we return a signed token (a long random-looking string).
2. The frontend saves that token and sends it back on every request in the
   "Authorization: Bearer <token>" header.
3. `get_current_user` reads that header, verifies the token, and loads the user.
   Every protected route depends on it, which is what keeps one user from seeing
   another user's findings (tenant isolation).

Passwords are never stored in plain text - we store a bcrypt hash.
"""

import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field

from db import db, now_iso

JWT_ALGORITHM = "HS256"
TOKEN_TTL_DAYS = 7  # how long a login stays valid


# --- password helpers -------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


# --- token helpers ----------------------------------------------------------
def _secret() -> str:
    return os.environ["JWT_SECRET"]


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_TTL_DAYS),
    }
    return jwt.encode(payload, _secret(), algorithm=JWT_ALGORITHM)


# --- request/response models -----------------------------------------------
class RegisterBody(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginBody(BaseModel):
    email: EmailStr
    password: str


def _public_user(user: dict) -> dict:
    """Strip the password hash before sending a user object to the client."""
    return {
        "id": str(user["_id"]),
        "name": user.get("name", ""),
        "email": user["email"],
        "role": user.get("role", "user"),
        "created_at": user.get("created_at"),
        "settings": user.get("settings", {}),
    }


# --- the dependency every protected route uses ------------------------------
_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials = Depends(_bearer),
) -> dict:
    token = creds.credentials if creds else None
    if not token:
        # also allow a raw Authorization header just in case
        header = request.headers.get("Authorization", "")
        if header.startswith("Bearer "):
            token = header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, _secret(), algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired, please log in again")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication token")


# --- routes -----------------------------------------------------------------
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register")
async def register(body: RegisterBody):
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    doc = {
        "name": body.name.strip(),
        "email": email,
        "password_hash": hash_password(body.password),
        "role": "user",
        "settings": {"retention_days": 90, "author_name": body.name.strip(), "contact_email": email},
        "created_at": now_iso(),
    }
    result = await db.users.insert_one(doc)
    doc["_id"] = result.inserted_id
    token = create_token(str(result.inserted_id), email)
    return {"token": token, "user": _public_user(doc)}


@router.post("/login")
async def login(body: LoginBody):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = create_token(str(user["_id"]), email)
    return {"token": token, "user": _public_user(user)}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return _public_user(user)


async def seed_admin():
    """Create the demo admin account on startup if it doesn't already exist."""
    email = os.environ["ADMIN_EMAIL"].lower()
    password = os.environ["ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": email})
    if not existing:
        await db.users.insert_one(
            {
                "name": "Demo Researcher",
                "email": email,
                "password_hash": hash_password(password),
                "role": "admin",
                "settings": {"retention_days": 90, "author_name": "Demo Researcher", "contact_email": email},
                "created_at": now_iso(),
            }
        )
    elif not verify_password(password, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(password)}})

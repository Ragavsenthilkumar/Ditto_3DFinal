"""Pydantic schemas for email and password authentication."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    accept_terms: bool = True
    remember_me: bool = True


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = True


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    is_email_verified: bool
    is_active: bool
    session_count: int
    last_login_at: Optional[datetime] = None
    created_at: datetime
    csrf_token: Optional[str] = None


class AuthSessionResponse(BaseModel):
    message: str
    user: UserResponse
    csrf_token: str


class LogoutResponse(BaseModel):
    message: str

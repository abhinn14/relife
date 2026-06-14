"""Pydantic v2 request models for the Auth Service."""
from pydantic import BaseModel


class SendOtpRequest(BaseModel):
    phone: str


class VerifyOtpRequest(BaseModel):
    phone: str
    otp: str


class UpdateProfileRequest(BaseModel):
    name: str

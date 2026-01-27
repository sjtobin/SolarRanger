from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from uuid import UUID

class UserCreate(BaseModel):
	fullName: str
	email: EmailStr
	password: str
	locale: Optional[str] = "en"

class UserResponse(BaseModel):
	id: UUID
	email: str
	fullName: str
	role: str
	avatarUrl: Optional[str]
	locale: str
	oauthProvider: Optional[str]
	totpEnabled: bool
	isActive: bool
	isVerified: bool
	isOnline: bool
	lastSeen: Optional[datetime]
	createdAt: datetime
	updatedAt: Optional[datetime]

# allows Pydantic to read directly from SQLAlchemy objects.
	model_config = {
		"from_attributes": True
	}

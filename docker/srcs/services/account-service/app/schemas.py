from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from uuid import UUID
from enum import Enum

class Locale(str, Enum):
	en = "en"
	de = "de"
	fr = "fr"

class UserCreate(BaseModel):
	fullName: str
	email: EmailStr
	password: str
	locale: Locale = Locale.en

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

class UserLogin(BaseModel):
	email: EmailStr
	password: str

class TwoFAVerify(BaseModel):
	code: str

class TwoFAEnable(BaseModel):
	userId: UUID

class TwoFADisable(BaseModel):
	userId: UUID
	password: str

class TwoFABackupCodes(BaseModel):
	codes: List[str]
	createdAt: str

class UpdateMe(BaseModel):
	fullName: Optional[str] = None
	locale: Optional[Locale] = None

class DeleteAccountRequest(BaseModel):
	confirmation: str

class AssessmentCreate(BaseModel):
	name: str
	areaHectares: float
	centerLat: float
	centerLng: float
	systemSizeKW: float
	annualEnergyMWh: float
	investmentCost: float
	annualRevenue: float
	paybackYears: float
	roiPercent: float
	co2SavingsTons: float
	monthlyData: Optional[List[dict]] = None
	polygon: Optional[dict] = None
	overlayUrls: Optional[dict] = None
	overlayBBox: Optional[dict] = None
	legend: Optional[dict] = None

class AssessmentResponse(BaseModel):
	id: UUID
	user_id: UUID
	name: str
	areaHectares: float
	centerLat: float
	centerLng: float
	systemSizeKW: float
	annualEnergyMWh: float
	investmentCost: float
	annualRevenue: float
	paybackYears: float
	roiPercent: float
	co2SavingsTons: float
	createdAt: datetime
	updatedAt: Optional[datetime]
	monthlyData: Optional[List[dict]] = None
	polygon: Optional[dict] = None
	overlayUrls: Optional[dict] = None
	overlayBBox: Optional[dict] = None
	legend: Optional[dict] = None

	model_config = {
		"from_attributes": True
	}

class InviteCreate(BaseModel):
	email: EmailStr
	role: str = "user"

class InviteResponse(BaseModel):
	email: EmailStr
	role: str
	status: str
	
	model_config = {
		"from_attributes": True
	}

class AdminUpdateUser(BaseModel):
	role: Optional[str] = None

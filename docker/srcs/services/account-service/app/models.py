import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Enum, JSON, Float, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base 


class User(Base):
	__tablename__ = "users"
	__table_args__ = {"extend_existing": True} 

	id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
	email = Column(String, unique=True, nullable=False)
	fullName = Column(String, nullable=False)
	role = Column(Enum("admin", "user", name="user_roles"), default="user", nullable=False)
	avatarUrl = Column(String, nullable=True)
	locale = Column(Enum("en", "de", "fr", name="locales"), default="en", nullable=False)
	oauthProvider = Column(String, nullable=True)
	totpEnabled = Column(Boolean, default=False, nullable=False)
	isActive = Column(Boolean, default=True, nullable=False)
	isVerified = Column(Boolean, default=False, nullable=False)
	isOnline = Column(Boolean, default=False, nullable=False)
	lastSeen = Column(DateTime, nullable=True)
	createdAt = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
	updatedAt = Column(DateTime(timezone=True), default=None, onupdate=lambda: datetime.now(timezone.utc), nullable=True)
	hashedPassword = Column(String, nullable=True)
	backupCodes = Column(JSON, nullable=True)
	totpSecret = Column(String, nullable=True)
	
	assessments = relationship("Assessment", back_populates="user", cascade="all, delete-orphan")


class Assessment(Base):
	__tablename__ = "assessments"
	__table_args__ = {"extend_existing": True}
	id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
	user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
	name = Column(String, nullable=False)
	areaHectares = Column(Float, nullable=False)
	centerLat = Column(Float, nullable=False)
	centerLng = Column(Float, nullable=False)
	
	systemSizeKW = Column(Float, nullable=False)
	annualEnergyMWh = Column(Float, nullable=False)
	investmentCost = Column(Float, nullable=False, default=0.0)
	annualRevenue = Column(Float, nullable=False)
	paybackYears = Column(Float, nullable=False)
	roiPercent = Column(Float, nullable=False, default=0.0)
	co2SavingsTons = Column(Float, nullable=False)
	
	createdAt = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
	updatedAt = Column(DateTime(timezone=True), default=None, onupdate=lambda: datetime.now(timezone.utc), nullable=True)
	monthlyData = Column(JSON, nullable=True)
	polygon = Column(JSON, nullable=True)
	overlayUrls = Column(JSON, nullable=True)
	overlayBBox = Column(JSON, nullable=True)
	legend = Column(JSON, nullable=True)

	user = relationship("User", back_populates="assessments")


class Invite(Base):
	__tablename__ = "invites"
	__table_args__ = {'extend_existing': True}

	email = Column(String, primary_key=True, unique=True, nullable=False)
	role = Column(String, default="user", nullable=True)
	status = Column(String, default="pending", nullable=True)

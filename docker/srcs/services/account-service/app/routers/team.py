from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from sqlalchemy.exc import IntegrityError
from datetime import datetime, timezone, timedelta
from app.error import AppError, create_error
from app.database import get_db
from app.schemas import UserResponse, InviteCreate, InviteResponse, DeleteAccountRequest
from app.utils import get_current_user
from app.models import User, Invite
import resend
import os

router = APIRouter(prefix="/api/v1/team", tags=["team"])

ONLINE_THRESHOLD = timedelta(minutes=2)
RESEND_API_KEY = os.getenv("RESEND_API_KEY")
BASE_URL = os.getenv("BASE_URL")

# GET TEAM MEMBERS

@router.get("/", response_model=List[UserResponse])
def get_team_members(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    users = db.query(User).all()
    for user in users:
        if user.lastSeen:
            # Make lastSeen timezone-aware if it isn't
            last_seen = user.lastSeen.replace(tzinfo=timezone.utc) if user.lastSeen.tzinfo is None else user.lastSeen
            user.isOnline = (now - last_seen) < ONLINE_THRESHOLD
        else:
            user.isOnline = False
    return users


@router.post("/invite", response_model=InviteResponse)
def create_invite(invite_in: InviteCreate, db: Session = Depends(get_db)):
    
    existing_user = db.query(User).filter(User.email == invite_in.email).first()
    if existing_user:
        raise create_error(
            AppError.USER_EXISTS,
            details={"field": "email"}
        )
    
    invite = Invite(email=invite_in.email, role=invite_in.role)

    db.add(invite)
    try:
        db.commit()
        db.refresh(invite)
    except IntegrityError:
        db.rollback()
        raise create_error(
	        AppError.INVITE_EMAIL_EXISTS,
	        details={"field": "email"}
		)

    invite_msg = f"Hello, you are invited to register on SolarScout: {BASE_URL}."

    resend.api_key = RESEND_API_KEY

    res = resend.Emails.send({
        "from": "noreply@crisppackettriangle.de",
        "to": invite_in.email,
        "subject": "SolarScout Invitation",
        "html": f"<p>{invite_msg}</p>"
    })
    return invite

@router.get("/invitations", response_model=List[InviteResponse])
def get_invites(db: Session = Depends(get_db)):
    return db.query(Invite).all()

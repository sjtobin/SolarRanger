from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from sqlalchemy.exc import IntegrityError

from error import AppError, create_error
from database import get_db
from schemas import UserResponse, InviteCreate, InviteResponse, DeleteAccountRequest
from utils import (
	get_current_user
)
from app.models import User, Invite


router = APIRouter(prefix="/api/v1/team", tags=["team"])

# GET TEAM MEMBERS

@router.get("/", response_model=List[UserResponse])
def get_team_members(db: Session = Depends(get_db)):
    return db.query(User).all()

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
    
    return invite

@router.get("/invitations", response_model=List[InviteResponse])
def get_invites(db: Session = Depends(get_db)):
    return db.query(Invite).all()
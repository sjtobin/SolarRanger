from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from schemas import UpdateMe, UserResponse
from utils import (
	get_current_user
)
from models import User

router = APIRouter(prefix="/api/v1/users", tags=["users"])

# UPDATE PROFILE

@router.patch("/me", response_model=UserResponse)
def update_me(
	update: UpdateMe,
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)):
	current_user.fullName = update.fullName
	current_user.locale = update.locale
	db.commit()
	return current_user
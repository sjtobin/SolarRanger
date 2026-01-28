from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from error import AppError, create_error

from database import get_db
from models import User
from schemas import UserCreate, UserResponse
from utils import hash_password
from error import create_error

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

@router.post("/register", response_model=UserResponse, status_code=201)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
	# Check if first user to assign admin role
	is_first_user = db.query(User).count() == 0
	role = "admin" if is_first_user else "user"

	# Hash password
	hashed_pwd = hash_password(user_in.password)

	user = User(
		email=user_in.email,
		fullName=user_in.fullName,
		locale=user_in.locale,
		role=role,
		hashedPassword=hashed_pwd
	)

	db.add(user)
	try:
		db.commit()
		db.refresh(user)
	except IntegrityError:
		db.rollback()
		raise create_error(
			AppError.EMAIL_EXISTS,
			details={"field": "email"}
		)

	return user
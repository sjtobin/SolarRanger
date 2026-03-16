from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from app.error import AppError, create_error
from app.database import get_db
from app.models import User, Invite
from app.schemas import UserCreate, UserResponse, UserLogin
from app.utils import (
    hash_password,
    verify_password,
    create_access_token,
    create_2fa_token,
    get_current_user,
    optional_current_user
)
from error import create_error
from datetime import datetime, timezone

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

#-----------------------REGISTER----------------------

@router.post("/register", response_model=UserResponse, status_code=201)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    # Check if first user to assign admin role
    # Attention: there could be data race for two 
    # simultanous Requests for first User
    is_first_user = db.query(User).count() == 0
    role = "admin" if is_first_user else "user"

    # TODO: validate password lenght here

    if not user_in.password or len(user_in.password) < 8:
        raise create_error(
            AppError.INVALID_PW,
            details={"field": "password"}
        )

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
    
    # If an invite exists for this email: apply invited role & mark accepted
    pending_invite = db.query(Invite).filter(Invite.email == user_in.email).first()
    if pending_invite:
        pending_invite.status = "accepted"
        # Apply invited role (first user stays admin regardless)
        if not is_first_user and pending_invite.role:
            user.role = pending_invite.role
    db.commit()
    db.refresh(user)   # reload so returned object reflects the updated role
    
    return user

#-----------------------LOGIN----------------------

@router.post("/login")
def login(user_in: UserLogin, db: Session = Depends(get_db)):

    user = db.query(User).filter(User.email == user_in.email).first()

    if not user or not verify_password(user_in.password, user.hashedPassword):
        raise create_error(AppError.INVALID_CREDENTIALS)

    if user.oauthProvider:
        raise create_error(AppError.OAUTH_USER_PASSWORD_LOGIN)

    if user.totpEnabled:
        twofa_token = create_2fa_token({"sub": str(user.id)})
        response = JSONResponse(
            status_code=202,
            content={"require2fa": True,
                    "userId": str(user.id)
            }
        )
        response.set_cookie(
            key="2fa_token",
            value=twofa_token,
            httponly=True,
            secure=True,
            samesite="lax",
            max_age=300
        )
        return response

    user.isVerified = True
    user.isOnline = True
    user.lastSeen = datetime.now(timezone.utc)
    db.commit()

    token_data = {"sub": str(user.id), "role": user.role}
    token = create_access_token(token_data)
    response = JSONResponse(
        status_code=status.HTTP_200_OK,
        content=UserResponse.model_validate(user).model_dump(mode="json")
    )
    response.set_cookie(
        key="auth_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=60*60*24
    )

    return response

#-----------------------ME----------------------

@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Update lastSeen + mark online on every session check (heartbeat)
    current_user.isOnline = True
    current_user.lastSeen = datetime.now(timezone.utc)
    db.commit()
    return current_user

#-----------------------LOGOUT----------------------

@router.post("/logout")
def logout(response: Response, current_user: User | None = Depends(optional_current_user), db: Session = Depends(get_db)):
    
    if current_user:
        current_user.isVerified = False
        current_user.isOnline = False
        current_user.lastSeen = datetime.now(timezone.utc)
        db.commit()
    
    response.delete_cookie(
        key="auth_token",
        secure=True,
        samesite="lax"
    )
    response.delete_cookie(
        key="2fa_token",
        secure=True,
        samesite="lax"
    )
    return

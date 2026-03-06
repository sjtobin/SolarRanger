from fastapi import Depends, Request
from sqlalchemy.orm import Session
from jose import JWTError

from app.database import get_db
from app.models import User
from app.error import create_error, AppError
from .tokens import decode_token
from .settings import SECRET_KEY, ALGORITHM
from jose import jwt



def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get("auth_token")
    if not token:
        raise create_error(AppError.MISSING_AUTH_TOKEN,
                           details={"field": "auth_token"}
        )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise create_error(AppError.INVALID_TOKEN,
                               details={"field": "auth_token"}
            )
    except JWTError:
        raise create_error(AppError.INVALID_TOKEN,
                            details={"field": "auth_token"}
        )
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise create_error(
            AppError.USER_NOT_FOUND,
            details={ "field": "userId" }
        )
    return user

def get_current_admin(current_user: User = Depends(get_current_user)):
    if not current_user.role == "admin":
        raise create_error(
            AppError.NOT_ADMIN,
            details={"field": "role"}
        )
    return current_user

def optional_current_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    token = request.cookies.get("auth_token")
    if not token:
        return None

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str | None = payload.get("sub")
        if not user_id:
            return None
    except JWTError:
        return None

    return db.query(User).filter(User.id == user_id).first()


def get_2fa_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("2fa_token")
    if not token:
        raise create_error(AppError.MISSING_AUTH_TOKEN,
                            details={"field": "2fa_token"}
        )

    payload = decode_token(token)
    if payload.get("type") != "2fa":
        raise create_error(AppError.INVALID_TOKEN,
                            details={"field": "2fa_token"}
        )

    user = db.query(User).get(payload["sub"])
    if not user:
        raise create_error(AppError.USER_NOT_FOUND,
                            details={ "field": "userId" }
        )

    return user
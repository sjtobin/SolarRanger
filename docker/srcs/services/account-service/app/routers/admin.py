from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.error import AppError, create_error
from app.database import get_db
from app.utils import (
    get_current_admin
)
from app.models import User
from uuid import UUID
from urllib.parse import urlparse
from app.schemas import UserResponse, AdminUpdateUser, UserInfo
from routers.users import UPLOAD_DIR
import os

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])

@router.patch("/users/{user_id}", response_model=UserResponse)
def update_user_by_admin(
    user_id: UUID,
    update_data: AdminUpdateUser,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise create_error(AppError.USER_NOT_FOUND)

    update_dict = update_data.model_dump(exclude_unset=True)

    if user.id == admin.id and "role" in update_dict and update_dict["role"] != "admin":
        raise create_error(
            AppError.ADMIN_SELF_ROLE_CHANGE,
            details={"field": "role"}
        )

    for field, value in update_dict.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    return user


@router.get("/users/{user_id}", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_user_info(user_id: UUID, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise create_error(
            AppError.USER_NOT_FOUND
        )
    
    if user.id == admin.id:
        admin_count = db.query(User).filter(User.role == "admin").count()
        user_count = db.query(User).count()
        if admin_count <= 1 and user_count > 1:
            raise create_error(AppError.LAST_ADMIN_DELETE)

    return user


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: UUID, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise create_error(
            AppError.USER_NOT_FOUND
        )

    if user.id == admin.id:
        admin_count = db.query(User).filter(User.role == "admin").count()
        user_count = db.query(User).count()
        if admin_count <= 1 and user_count > 1:
            raise create_error(AppError.LAST_ADMIN_DELETE)

    if user.avatarUrl:
        try:
            parsed_url = urlparse(user.avatarUrl)
            old_filename = os.path.basename(parsed_url.path)
            old_file_path = UPLOAD_DIR / old_filename
            if old_file_path.exists() and old_file_path.is_file():
                old_file_path.unlink()
        except Exception:
            pass

    # Delete associated invite if it exists
    from app.models import Invite
    invite = db.query(Invite).filter(Invite.email == user.email).first()
    if invite:
        db.delete(invite)

    db.delete(user)
    db.commit()

from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException, Query
from sqlalchemy.orm import Session
from pathlib import Path
from PIL import Image, UnidentifiedImageError
from urllib.parse import urlparse
from app.database import get_db
from app.schemas import UpdateMe, UserResponse, DeleteAccountRequest
from app.utils import (
	get_current_user
)
from app.models import User
from app.error import AppError, create_error
import shutil
import uuid
import threading
import os
import logging

logger = logging.getLogger("account-service")

# -------------------------------------------------------
# ROUTES TO USER MANAGEMENT
# -------------------------------------------------------

router = APIRouter(prefix="/api/v1/users", tags=["users"])

# -------------------------------------------------------
# UPDATE PROFILE
# -------------------------------------------------------

@router.patch("/me", response_model=UserResponse)
def update_me(
	update: UpdateMe,
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)):

	update_data = update.model_dump(exclude_unset=True)

	# Re-query user to attach to current session
	user = db.query(User).filter(User.id == current_user.id).first()
	for field, value in update_data.items():
		setattr(user, field, value)

	db.commit()
	db.refresh(user)

	return user

# -------------------------------------------------------
# UPLOAD AVATAR
# -------------------------------------------------------

UPLOAD_DIR = Path("media/avatars")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Map allowed MIME types to safe file extensions
ALLOWED_MIME_TYPES = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
}

base_url = os.getenv("BASE_URL")

@router.post("/me/avatar")
def upload_avatar(
	request: Request,
	avatar: UploadFile = File(...),
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)):

	if avatar.content_type not in ALLOWED_MIME_TYPES:
		raise HTTPException(status_code=400, detail="Invalid image type")

	try:
		image = Image.open(avatar.file)
		image.verify()
		avatar.file.seek(0)
	except (UnidentifiedImageError, OSError):
		raise HTTPException(status_code=400, detail="Uploaded file is not a valid image")

	extension = ALLOWED_MIME_TYPES[avatar.content_type]
	filename = f"{uuid.uuid4()}.{extension}"
	file_path = UPLOAD_DIR.joinpath(filename)

	with file_path.open("wb") as buffer:
		shutil.copyfileobj(avatar.file, buffer)

	avatar_url = f"{base_url}media/avatars/{filename}"

	if current_user.avatarUrl:
		try:
			parsed_url = urlparse(current_user.avatarUrl)
			old_filename = os.path.basename(parsed_url.path)
			old_file_path = UPLOAD_DIR / old_filename

			# Security check
			if old_file_path.exists() and old_file_path.is_file():
				old_file_path.unlink()
		except Exception:
			# logging here?
			pass

	# Re-query from this session to avoid cross-session conflicts
	user = db.query(User).filter(User.id == current_user.id).first()
	user.avatarUrl = avatar_url
	db.commit()
	db.refresh(user)

	return {"avatarUrl": avatar_url}


@router.delete("/me/avatar")
def remove_avatar(
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	if not current_user.avatarUrl:
		raise HTTPException(status_code=400, detail="No avatar to remove")

	# Delete the file from disk
	try:
		parsed_url = urlparse(current_user.avatarUrl)
		old_filename = os.path.basename(parsed_url.path)
		old_file_path = UPLOAD_DIR / old_filename
		if old_file_path.exists() and old_file_path.is_file():
			old_file_path.unlink()
	except Exception:
		pass

	# Clear avatarUrl in DB
	current_user.avatarUrl = None
	db.commit()
	db.refresh(current_user)

	return {"message": "Avatar removed"}


@router.delete("/me")
def delete_account(
    delete_request: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if delete_request.confirmation != "DELETE":
        raise HTTPException(status_code=400, detail="You must type 'DELETE' to confirm account deletion.")

    user = db.query(User).filter(User.id == current_user.id).first()

	# Root Cause Fix: Prevent the last admin from deleting themselves (GDPR)
    if user.role == "admin":
        admin_count = db.query(User).filter(User.role == "admin").count()
        user_count = db.query(User).count()
        if admin_count <= 1 and user_count > 1:
            raise create_error(AppError.LAST_ADMIN_DELETE)

	# Delete user's avatar file if it exists
    if user.avatarUrl:
        try:
            parsed_url = urlparse(user.avatarUrl)
            old_filename = os.path.basename(parsed_url.path)
            old_file_path = UPLOAD_DIR / old_filename
            if old_file_path.exists() and old_file_path.is_file():
                old_file_path.unlink()
        except Exception:
            pass

	# Delete user's invite if it exists
    from app.models import Invite
    invite = db.query(Invite).filter(Invite.email == user.email).first()
    if invite:
        db.delete(invite)

	# Delete user from database
    db.delete(user)
    db.commit()

    logger.info("User %s deleted successfully", current_user.id)
    return {"detail": "Account deleted successfully."}


from typing import List
from app.models import Assessment
from app.schemas import AssessmentCreate, AssessmentResponse

@router.get("/me/assessments", response_model=List[AssessmentResponse])
def get_my_assessments(
offset: int = Query(0, ge=0),
limit: int | None = Query(None, ge=1, le=1000),
current_user: User = Depends(get_current_user),
db: Session = Depends(get_db)
):
	query = db.query(Assessment).filter(Assessment.user_id == current_user.id).order_by(Assessment.createdAt.desc())
	if limit is not None:
		query = query.offset(offset).limit(limit)
	assessments = query.all()
	return assessments

@router.post("/me/assessments", response_model=AssessmentResponse)
def create_assessment(
payload: AssessmentCreate,
current_user: User = Depends(get_current_user),
db: Session = Depends(get_db)
):
	new_assessment = Assessment(
user_id=current_user.id,
**payload.model_dump()
	)
	db.add(new_assessment)
	db.commit()
	db.refresh(new_assessment)
	return new_assessment

@router.delete("/me/assessments/{assessment_id}")
def delete_assessment(
assessment_id: str,
current_user: User = Depends(get_current_user),
db: Session = Depends(get_db)
):
	assessment = db.query(Assessment).filter(
Assessment.id == assessment_id, 
Assessment.user_id == current_user.id
).first()
	
	if not assessment:
		raise HTTPException(status_code=404, detail="Assessment not found")
		
	db.delete(assessment)
	db.commit()
	return {"message": "Assessment deleted successfully"}

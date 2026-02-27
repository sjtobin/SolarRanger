from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from pathlib import Path
import shutil
import uuid
from PIL import Image, UnidentifiedImageError
from urllib.parse import urlparse
import os

from app.database import get_db
from app.schemas import UpdateMe, UserResponse, DeleteAccountRequest
from app.utils import (
	get_current_user
)
from app.models import User


router = APIRouter(prefix="/api/v1/users", tags=["users"])

# UPDATE PROFILE

@router.patch("/me", response_model=UserResponse)
def update_me(
	update: UpdateMe,
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)):

	update_data = update.model_dump(exclude_unset=True)

	for field, value in update_data.items():
		setattr(current_user, field, value)

	db.commit()
	db.refresh(current_user)

	return current_user

# UPLOAD AVATAR

UPLOAD_DIR = Path("media/avatars")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Map allowed MIME types to safe file extensions
ALLOWED_MIME_TYPES = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
}

@router.post("/me/avatar")
def upload_avatar(
	request: Request,
	avatar: UploadFile = File(...),
	current_user: User = Depends(get_current_user),
	db: Session = Depends(get_db)):

	if avatar.content_type not in ALLOWED_MIME_TYPES:
		raise HTTPException(status_code=400, detail="Invalid image type")
# need to create proper errors?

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

	# need to set up nginx and https(TSL) and check if it still works
	avatar_url = f"{request.base_url}media/avatars/{filename}"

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

	current_user.avatarUrl = avatar_url
	db.commit()
	db.refresh(current_user)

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
		raise HTTPException(
			status_code=400,
			detail="You must type 'DELETE' to confirm account deletion."
		)

	# Delete user's avatar file if it exists
	if current_user.avatarUrl:
		try:
			parsed_url = urlparse(current_user.avatarUrl)
			old_filename = os.path.basename(parsed_url.path)
			old_file_path = UPLOAD_DIR / old_filename
			if old_file_path.exists() and old_file_path.is_file():
				old_file_path.unlink()
		except Exception:
			# Optional: log this exception
			pass

	# Delete user from database
	db.delete(current_user)
	db.commit()

	return {"detail": "Account deleted successfully."}



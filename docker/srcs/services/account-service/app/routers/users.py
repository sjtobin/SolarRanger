from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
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
import redis

# -------------------------------------------------------
# INIT REDIS (redundatnt if using backend as proxy for del jobs)
# -------------------------------------------------------

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
REDIS_SSL = os.getenv("REDIS_SSL", "false").lower() in {"1", "true", "yes"}
REDIS_CA_CERT = os.getenv("REDIS_CA_CERT", "/certs/ca.crt")

redis_kwargs = {
    "host": REDIS_HOST,
    "port": REDIS_PORT,
    "decode_responses": True,
    "ssl": True,
    "ssl_ca_certs": REDIS_CA_CERT,
}

# create python object to talk to redis server
r = redis.Redis(**redis_kwargs)

# REDIS_RESULT_STREAM defaults to gdpr:delete
RESULT_STREAM = os.getenv("REDIS_GDPR_DELETE_STREAM", "gdpr:delete")

# TODO: complete account-service delet job poller
# all services should poll for this job. However, the job should not be deleted
# rather the service should inform backend of completed job or else error
def _delete_request_poller():
    pass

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


# -------------------------------------------------------
# POLL REDIS FOR GDPR DELETE REQUESTS (redundant)
# -------------------------------------------------------

@router.on_event("startup")
def start_delete_request_poller():
    t = threading.Thread(target=_delete_request_poller, daemon=True)
    t.start()


# testing forwarding of requests from backend
import logging
logger = logging.getLogger("account-service")
#############################################

# @router.delete("/me")
# def delete_account(
# 	delete_request: DeleteAccountRequest,
# 	current_user: User = Depends(get_current_user),
# 	db: Session = Depends(get_db)
# ):
#     # log request received
#     logger.info("DELETE /me called for user_id=%s, confirmation=%s",
#         current_user.id if current_user else "unknown",
#         delete_request.confirmation)
#     #####

#     if delete_request.confirmation != "DELETE":
#         raise HTTPException(
# 			status_code=400,
# 			detail="You must type 'DELETE' to confirm account deletion."
# 		)

# 	# Delete user's avatar file if it exists
#     if current_user.avatarUrl:
#         try:
#             parsed_url = urlparse(current_user.avatarUrl)
#             old_filename = os.path.basename(parsed_url.path)
#             old_file_path = UPLOAD_DIR / old_filename
#             if old_file_path.exists() and old_file_path.is_file():
#                 old_file_path.unlink()
#         except Exception:
# 	        # Optional: log this exception
# 	        pass

# 	# Delete user from database
#     db.delete(current_user)
#     db.commit()
    
#     #####
#     logger.info("User %s deleted successfully", current_user.id)
# 	#####

#     return {"detail": "Account deleted successfully."}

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
        if admin_count <= 1:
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
            # Optional: log this exception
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
current_user: User = Depends(get_current_user),
db: Session = Depends(get_db)
):
	assessments = db.query(Assessment).filter(Assessment.user_id == current_user.id).all()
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

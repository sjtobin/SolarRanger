from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.utils import (
    generate_totp_secret,
    verify_totp_code,
    generate_backup_codes,
    verify_password,
    format_totp_secret_for_display,
    get_current_user,
    get_2fa_user,
    create_access_token
)
from app.schemas import (
    TwoFAVerify,
    TwoFAEnable,
    TwoFADisable,
    TwoFABackupCodes,
    UserResponse
)
from app.error import AppError, create_error
from datetime import datetime, timezone
import pyotp
import urllib

router = APIRouter(prefix="/api/v1/auth/2fa", tags=["2fa"])

# ----------------- GENERATE SECRET -----------------
@router.post("/generate")
def generate_2fa_secret(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    secret = generate_totp_secret()
    current_user.totpSecret = secret
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    issuer_name = "SolarScout"
    user_email = current_user.email
    otpauth_url = pyotp.totp.TOTP(secret).provisioning_uri(name=user_email, issuer_name=issuer_name)
    qr_code_url = f"https://api.qrserver.com/v1/create-qr-code/?data={urllib.parse.quote(otpauth_url)}"
    # ATTENTION!!! i think i should not send raw secret
    #  like this in production. even if frontend expects it?
    return {
        "secret": secret,
        "qrCodeUrl": qr_code_url,
        "manualEntryKey": format_totp_secret_for_display(secret)
    }

# ----------------- VERIFY CODE -----------------
@router.post("/verify")
def verify_2fa_code(data: TwoFAVerify, current_user: User = Depends(get_2fa_user), db: Session = Depends(get_db)):
    if not current_user.totpSecret:
        raise create_error(AppError.TWOFA_NOT_SETUP,
                            details={ "field": "totpSecret" }
        )
    if not verify_totp_code(current_user.totpSecret, data.code):
        raise create_error(AppError.INVALID_2FA,
                           details={"field": "code"}
        )

    current_user.isVerified = True
    current_user.isOnline = True
    db.commit()

    token_data = {"sub": str(current_user.id), "role": current_user.role}
    token = create_access_token(token_data)

    response = JSONResponse(
        status_code=status.HTTP_200_OK,
        content=UserResponse.model_validate(current_user).model_dump(mode="json")
    )
    response.set_cookie(
        key="auth_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=60 * 60 * 24
    )
    response.delete_cookie("2fa_token")

    return response

# ----------------- ENABLE 2FA -----------------
@router.post("/enable", response_model=TwoFABackupCodes)
def enable_2fa(data: TwoFAEnable, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == data.userId).first()
    if not user:
        raise create_error(AppError.USER_NOT_FOUND,
                           details={ "field": "userId" }
        )
    if not user.totpSecret:
        raise create_error(AppError.TWOFA_NOT_SETUP,
                            details={ "field": "totpSecret" }
        )

    user.totpEnabled = True
    backup_codes = generate_backup_codes()
    user.backupCodes = backup_codes
    db.add(user)
    db.commit()
    return TwoFABackupCodes(codes=backup_codes, createdAt=datetime.now(timezone.utc).isoformat())

# ----------------- DISABLE 2FA -----------------
@router.post("/disable")
def disable_2fa(data: TwoFADisable, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == data.userId).first()
    if not user or not verify_password(data.password, user.hashedPassword):
        raise create_error(AppError.INVALID_CREDENTIALS)

    user.totpEnabled = False
    user.totpSecret = None
    user.backupCodes = []
    db.add(user)
    db.commit()
    return {"status": "2FA disabled"}

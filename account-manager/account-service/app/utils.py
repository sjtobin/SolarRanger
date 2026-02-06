# from passlib.context import CryptContext
# from jose import jwt, JWTError
# from datetime import datetime, timedelta, timezone
# import pyotp
# import os
# import string
# import random
# from fastapi import Depends, Request
# from sqlalchemy.orm import Session
# from database import get_db
# from models import User
# from error import create_error, AppError


# pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# def hash_password(password: str) -> str:
#     return pwd_context.hash(password)

# def verify_password(password: str, hashed: str) -> bool:
#     return pwd_context.verify(password, hashed)

# SECRET_KEY = os.getenv("SECRET_KEY")
# if not SECRET_KEY:
#     raise RuntimeError("SECRET_KEY environment variable not set")
# ALGORITHM = "HS256"
# ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24
# TWOFA_TOKEN_EXPIRE_MINUTES = 5

# def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
#     to_encode = data.copy()
#     expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
#     to_encode.update({"exp": expire})
#     return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# def create_2fa_token(data: dict) -> str:
#     payload = data.copy()
#     payload.update({
#         "exp": datetime.now(timezone.utc) + timedelta(minutes=TWOFA_TOKEN_EXPIRE_MINUTES),
#         "type": "2fa"
#     })
#     return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

# def decode_token(token: str) -> dict:
#     return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

# def verify_totp_code(secret: str, code: str) -> bool:
#     totp = pyotp.TOTP(secret)
#     return totp.verify(code)

# def generate_totp_secret() -> str:
#     return pyotp.random_base32()

# def generate_backup_codes(n=10, length=8) -> list[str]:
#     codes = []
#     for _ in range(n):
#         code = "-".join(
#             ''.join(random.choices(string.ascii_uppercase + string.digits, k=4)) 
#             for _ in range(2)
#         )
#         codes.append(code)
#     return codes

# def get_2fa_user(request: Request, db: Session = Depends(get_db)):
#     token = request.cookies.get("2fa_token")
#     if not token:
#         raise create_error(AppError.MISSING_AUTH_TOKEN,
#                             details={"field": "2fa_token"}
#         )
#     payload = decode_token(token)
#     if payload.get("type") != "2fa":
#         raise create_error(AppError.INVALID_TOKEN,
#                             details={"field": "2fa_token"}
#         )

#     user = db.query(User).get(payload["sub"])
#     if not user:
#         raise create_error(AppError.USER_NOT_FOUND,
#                             details={ "field": "userId" }
#         )

#     return user

# def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
#     token = request.cookies.get("auth_token")
#     if not token:
#         raise create_error(AppError.MISSING_AUTH_TOKEN,
#                            details={"field": "auth_token"}
#         )

#     try:
#         payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
#         user_id: str = payload.get("sub")
#         if user_id is None:
#             raise create_error(AppError.INVALID_TOKEN,
#                                details={"field": "auth_token"}
#             )
#     except JWTError:
#         raise create_error(AppError.INVALID_TOKEN,
#                             details={"field": "auth_token"}
#         )
#     user = db.query(User).filter(User.id == user_id).first()
#     if not user:
#         raise create_error(AppError.USER_NOT_FOUND,
#                             details={ "field": "userId" }
#         )
#     return user

# def format_totp_secret_for_display(secret: str) -> str:
#     # Group into chunks of 4 for readability
#     return "-".join(secret[i:i+4] for i in range(0, len(secret), 4))

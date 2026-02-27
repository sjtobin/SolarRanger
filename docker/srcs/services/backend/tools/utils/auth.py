import os
import jwt
from typing import Optional
from fastapi import Request

JWT_SECRET = os.getenv("JWT_SECRET", "super-secret-key-for-development")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

def get_current_user_id(request: Request) -> Optional[str]:
    token = request.cookies.get("auth_token")
    if not token:
        # fallback to Authorization header
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
            
    if not token:
        return None
        
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload.get("sub")  # user ID is stored in 'sub'
    except jwt.PyJWTError:
        return None

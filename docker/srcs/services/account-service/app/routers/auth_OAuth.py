from fastapi import APIRouter, Depends, Request, HTTPException
from fastapi.responses import RedirectResponse
import os
import requests

from sqlalchemy.orm import Session
from app.database import get_db

from app.utils import create_access_token
from app.models import User

import secrets

router = APIRouter(prefix="/api/v1/auth/oauth", tags=["oauth"])

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI")

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

FRONTEND_URL = os.getenv("FRONTEND_URL", "https://localhost")

@router.get("/google")
def oauth_google_login(redirect_uri: str = f"{FRONTEND_URL}/dashboard"):
	
	csrf_state = secrets.token_urlsafe(16)
	
	params = {
		"client_id": GOOGLE_CLIENT_ID,
		"response_type": "code",
		"scope": "openid email profile",
		"redirect_uri": GOOGLE_REDIRECT_URI,
		"state": csrf_state,
		"access_type": "offline",
		"prompt": "consent"
	}

	url = requests.Request("GET", GOOGLE_AUTH_URL, params=params).prepare().url
	response = RedirectResponse(url)

	response.set_cookie(
		key="oauth_state",
		value=csrf_state,
		httponly=True,
		secure=False,  # dev only, True in prod
		samesite="lax",
		max_age=300
	)

	response.set_cookie(
		key="oauth_frontend_redirect",
		value=redirect_uri,
		httponly=False,
		secure=False,
		samesite="lax",
		max_age=300
	)

	return response


@router.get("/google/callback")
def oauth_google_callback(
	code: str,
	request: Request,
	state: str = f"{FRONTEND_URL}/dashboard",
	db: Session = Depends(get_db)
	):

	# CSRF validation
	csrf_cookie = request.cookies.get("oauth_state")
	if not csrf_cookie or csrf_cookie != state:
		raise HTTPException(status_code=400, detail="Invalid OAuth state (CSRF detected)")

	# Exchange code for token
	token_resp = requests.post(
		GOOGLE_TOKEN_URL,
		data={
			"code": code,
			"client_id": GOOGLE_CLIENT_ID,
			"client_secret": GOOGLE_CLIENT_SECRET,
			"redirect_uri": GOOGLE_REDIRECT_URI,
			"grant_type": "authorization_code"
		},
		headers={"Content-Type": "application/x-www-form-urlencoded"}
	)

	token_data = token_resp.json()
	access_token = token_data.get("access_token")

	# Errors should be redirect errors here? JSONResponse for now
	if not access_token:
		return JSONResponse({"error": token_data}, status_code=400)
		#return RedirectResponse(url=f"{FRONTEND_URL}/login?error=oauth_failed")

	# Get user profile
	userinfo_resp = requests.get(
		GOOGLE_USERINFO_URL,
		headers={"Authorization": f"Bearer {access_token}"}
	)

	profile = userinfo_resp.json()
	email = profile.get("email")
	full_name = profile.get("name")
	avatar_url = profile.get("picture")

	if not email:
		return JSONResponse({"error": "No email returned"}, status_code=400)
		#return RedirectResponse(url=f"{FRONTEND_URL}/login?error=no_email")

	# Find or create user
	user = db.query(User).filter(User.email == email).first()

	if not user:
		is_first_user = db.query(User).count() == 0
		role = "admin" if is_first_user else "user"

		user = User(
			email=email,
			fullName=full_name,
			avatarUrl=avatar_url,
			oauthProvider="google",
			isVerified=True,
			isOnline=True,
			role=role
		)
		db.add(user)
		db.commit()
		db.refresh(user)

	# Create JWT
	token = create_access_token({"sub": str(user.id), "role": user.role})

	frontend_redirect = request.cookies.get("oauth_frontend_redirect") or state
	response = RedirectResponse(url=frontend_redirect, status_code=302) # else defaults to 307

	# Set cookie (DEV MODE)
	response.set_cookie(
		key="auth_token",
		value=token,
		httponly=True,
		secure=False,  # IMPORTANT for HTTP dev
		samesite="lax",
		max_age=60*60*24
	)

	return response

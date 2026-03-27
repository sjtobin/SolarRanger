from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi import HTTPException
from enum import Enum


    # Central list of all application errors.
    # Each entry defines how an error is sent to the frontend.
class AppError(Enum):
    EMAIL_EXISTS = {
        "error_key": "auth.email_exists",
        "message": "Email already registered",
        "status_code": 409
    }

    INVALID_CREDENTIALS = {
        "error_key": "auth.invalid_credentials",
        "message": "Invalid email or password",
        "status_code": 401
    }

    USER_NOT_FOUND = {
        "error_key": "auth.user_not_found",
        "message": "User not found",
        "status_code": 404
    }

    MISSING_AUTH_TOKEN = {
        "error_key": "auth.missing_auth_token",
        "message": "Missing auth token",
        "status_code": 401
    }

    INVALID_TOKEN = {
        "error_key": "auth.invalid_token",
        "message": "Invalid auth token",
        "status_code": 401
    }

    TWOFA_NOT_SETUP = {
        "error_key": "auth.2fa_not_setup",
        "message": "Two-factor authentication is not configured for this user",
        "status_code": 400
    }

    INVALID_2FA = {
        "error_key": "auth.2fa_invalid",
        "message": "Code does not match",
        "status_code": 401
    }

    OAUTH_USER_PASSWORD_LOGIN = {
        "error_key": "auth.oauth_password_login",
        "message": "This account was created using Google login. Please use 'Login with Google'",
        "status_code": 400
    }

    INVITE_EMAIL_EXISTS = {
        "error_key": "invite.email_exists",
        "message": "User already invited",
        "status_code": 409
    }

    USER_EXISTS = {
        "error_key": "invite.user_exists",
        "message": "User already registered",
        "status_code": 409
    }

    NOT_ADMIN = {
        "error_key": "admin.not_admin",
        "message": "Permission denied: user is not admin",
        "status_code": 403
    }

    ADMIN_SELF_DELETE = {
        "error_key": "admin.self_delete",
        "message": "Admin can not delete himself",
        "status_code": 400
    }

    ADMIN_SELF_ROLE_CHANGE = {
        "error_key": "admin.self_change_role",
        "message": "Admin can not change its own role",
        "status_code": 400
    }

    LAST_ADMIN_DELETE = {
        "error_key": "admin.last_admin_delete",
        "message": "You are the last admin in the system. Please promote another user to admin before deleting your account.",
        "status_code": 400
    }

    INVALID_PW = {
        "error_key": "admin.invalid_password",
        "message": "Password must have at least 8 characters",
        "status_code": 400
    }


def validation_exception_handler(request: Request, exc: RequestValidationError):
    # convert Pydantic validation errors into contract errors.
    # pydantic returns a list of errors so we just take first error
    # and get the last field.
    first_error = exc.errors()[0]
    field = first_error["loc"][-1]
    #get the humanreadable message
    message = first_error["msg"]

    return JSONResponse(
        status_code=400,
        content={
            "error_key": "validation.invalid_request",
            "message": message,
            "details": {"field": field}
        }
    )

    # This is maybe a bit too much and not needed but it makes
    # sure there is a fallback error in the contract format.
def http_exception_handler(request: Request, exc: HTTPException):
    # if it already follows the contract, send as is
    if isinstance(exc.detail, dict) and "error_key" in exc.detail:
        return JSONResponse(
            status_code=exc.status_code,
            content=exc.detail
        )

    # fallback for other HTTPExceptions
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error_key": "internal.error",
            "message": str(exc.detail),
            "details": {}
        }
    )

    # Converts an AppError into a FastAPI HTTPException.
    # Keeps all error responses consistent.
def create_error(
    error: AppError,
    *,
    message: str | None = None,
    details: dict | None = None,
):
    data = error.value

    return HTTPException(
        status_code=data["status_code"],
        detail={
            "error_key": data["error_key"],
            "message": message or data["message"],
            "details": details or {},
        },
    )

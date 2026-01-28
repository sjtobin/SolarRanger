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
        "status_code": 409,
    }


async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # convert Pydantic errors into contract errors.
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
async def http_exception_handler(request: Request, exc: HTTPException):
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

# def create_error(error_key: str, message: str, details: dict = {}, status_code: int = 400):
#    return HTTPException(
#        status_code=status_code,
#        detail={"error_key": error_key, "message": message, "details": details}
#     )


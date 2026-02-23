from fastapi import FastAPI, HTTPException
from routers import auth, auth_2fa, users, auth_OAuth
from fastapi.middleware.cors import CORSMiddleware
from database import Base, engine, SessionLocal
from error import validation_exception_handler, http_exception_handler
from fastapi.exceptions import RequestValidationError
from sqlalchemy import text

Base.metadata.create_all(bind=engine)

app = FastAPI(title="account-service")

# catch Pydantic validation errors
app.add_exception_handler(RequestValidationError, validation_exception_handler)

# catch business logic errors (HTTPException)
app.add_exception_handler(HTTPException, http_exception_handler)

# This is just for testing avatar picture the static file will be served directly by nginx
from fastapi.staticfiles import StaticFiles
app.mount("/media", StaticFiles(directory="media"), name="media")


# connect backend with react dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(auth_2fa.router)
app.include_router(users.router)
app.include_router(auth_OAuth.router)

@app.get("/health")
def health() -> dict[str, str]:
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        return {"status": "ok"}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"unhealthy: {e}")


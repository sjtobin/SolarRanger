from fastapi import FastAPI, HTTPException
from app.routers import auth, auth_2fa, users, auth_OAuth, team, admin
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine, SessionLocal
from app.error import validation_exception_handler, http_exception_handler
from fastapi.exceptions import RequestValidationError
from sqlalchemy import text

Base.metadata.create_all(bind=engine)


def ensure_assessment_columns() -> None:
    if engine.dialect.name != "postgresql":
        return

    with engine.begin() as conn:
        conn.execute(
            text(
                'ALTER TABLE assessments ADD COLUMN IF NOT EXISTS "investmentCost" DOUBLE PRECISION NOT NULL DEFAULT 0.0'
            )
        )
        conn.execute(
            text(
                'ALTER TABLE assessments ADD COLUMN IF NOT EXISTS "roiPercent" DOUBLE PRECISION NOT NULL DEFAULT 0.0'
            )
        )


ensure_assessment_columns()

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
    allow_origins=[
        "https://127.0.0.1:8443",
        "https://localhost:8443",
        "https://127.0.0.1",
        "https://localhost",        
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(auth_2fa.router)
app.include_router(users.router)
app.include_router(auth_OAuth.router)
app.include_router(admin.router)
app.include_router(team.router)

@app.get("/health")
def health() -> dict[str, str]:
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok"}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"unhealthy: {e}")
    finally:
        db.close()


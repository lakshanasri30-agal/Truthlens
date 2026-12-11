from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analytics, auth, documents, health, verification
from app.core.config import get_settings
from app.core.logging_config import configure_logging
from app.core.rate_limiter import RateLimitMiddleware
from app.database.session import Base, engine

configure_logging()
settings = get_settings()

# Ensure database tables exist at startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="AI-Powered Claim Verification and Trust Analysis Platform",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware, requests_per_minute=settings.RATE_LIMIT_PER_MINUTE)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(verification.router)
app.include_router(analytics.router)


@app.get("/")
def root():
    return {
        "name": settings.APP_NAME,
        "docs": "/docs",
        "health": "/api/health",
    }

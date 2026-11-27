import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.core.limiter import limiter
from app.routers import auth, files, folders, shares, recycle_bin, dashboard, users, activity, health
from app.models import User, Folder, File, StorageUsage
from app.core.security import get_password_hash

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("cloudvault")


def seed_initial_data():
    """Seed initial demo users and samples if the database is empty."""
    db = SessionLocal()
    try:
        # Check if users exist
        user_count = db.query(User).count()
        if user_count == 0:
            logger.info("Initializing fresh database with demo accounts...")
            
            # Admin user
            admin = User(
                email="admin@cloudvault.io",
                username="admin",
                full_name="CloudVault Administrator",
                hashed_password=get_password_hash("Admin123!"),
                role="admin",
                storage_quota_bytes=1024 * 1024 * 1024,  # 1 GB
                storage_used_bytes=0
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)

            db.add(StorageUsage(
                user_id=admin.id,
                used_bytes=0,
                total_files=0,
                total_folders=0,
                quota_bytes=admin.storage_quota_bytes
            ))

            # Standard user
            demo_user = User(
                email="user@cloudvault.io",
                username="demouser",
                full_name="Sarah Jenkins",
                hashed_password=get_password_hash("User123!"),
                role="user",
                storage_quota_bytes=500 * 1024 * 1024,  # 500 MB
                storage_used_bytes=0
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)

            db.add(StorageUsage(
                user_id=demo_user.id,
                used_bytes=0,
                total_files=0,
                total_folders=0,
                quota_bytes=demo_user.storage_quota_bytes
            ))

            # Sample folders for demo user
            f_work = Folder(name="Work Documents", user_id=demo_user.id, parent_id=None)
            f_media = Folder(name="Media & Photos", user_id=demo_user.id, parent_id=None)
            f_finance = Folder(name="Finance & Taxes", user_id=demo_user.id, parent_id=None)
            db.add_all([f_work, f_media, f_finance])
            db.commit()
            db.refresh(f_work)

            # Subfolder
            f_projects = Folder(name="2026 Strategy", user_id=demo_user.id, parent_id=f_work.id)
            db.add(f_projects)
            db.commit()

            logger.info("Demo users and initial folders seeded successfully.")
    except Exception as e:
        logger.error(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create tables and seed
    Base.metadata.create_all(bind=engine)
    seed_initial_data()
    yield
    # Shutdown logic if needed


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Secure Cloud File Management System with AWS S3 Object Storage & PostgreSQL",
    lifespan=lifespan
)

# Attach rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS Configuration
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost",
    "http://127.0.0.1",
    "*"  # Allows smooth development across container networks and local ports
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
v1_str = settings.API_V1_STR
app.include_router(auth.router, prefix=v1_str)
app.include_router(files.router, prefix=v1_str)
app.include_router(folders.router, prefix=v1_str)
app.include_router(shares.router, prefix=v1_str)
app.include_router(recycle_bin.router, prefix=v1_str)
app.include_router(dashboard.router, prefix=v1_str)
app.include_router(users.router, prefix=v1_str)
app.include_router(activity.router, prefix=v1_str)
app.include_router(health.router, prefix=v1_str)


@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs_url": "/docs",
        "health_check": f"{settings.API_V1_STR}/health"
    }

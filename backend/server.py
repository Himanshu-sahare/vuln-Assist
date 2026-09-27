"""
server.py
---------
The FastAPI entry point. It does three simple things:
  1. Loads environment variables and configures CORS + logging.
  2. Wires up every router under a single "/api" prefix (required by the platform).
  3. On startup: creates DB indexes, seeds the demo admin account and initialises
     object storage.

All the real logic lives in the focused modules (auth, analysis, reports, ...),
which keeps this file short and easy to read.
"""

from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent / ".env")

import logging  # noqa: E402
import os  # noqa: E402

from fastapi import APIRouter, FastAPI  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402

from db import ensure_indexes  # noqa: E402
from auth import router as auth_router, seed_admin  # noqa: E402
from routes_findings import router as findings_router  # noqa: E402
from routes_chat import router as chat_router  # noqa: E402
from routes_misc import router as misc_router  # noqa: E402
from storage import init_storage  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("vulnassist")

app = FastAPI(title="AI Vulnerability Validation & Reporting Assistant")

# Everything is namespaced under /api so the Kubernetes ingress routes it to the backend.
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"status": "ok", "service": "AI Vulnerability Validation & Reporting Assistant"}


@api_router.get("/health")
async def health():
    return {"status": "healthy"}


# mount the feature routers
api_router.include_router(auth_router)
api_router.include_router(findings_router)
api_router.include_router(chat_router)
api_router.include_router(misc_router)
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await ensure_indexes()
    await seed_admin()
    try:
        init_storage()
        logger.info("Object storage initialised")
    except Exception as exc:
        logger.error("Storage init failed: %s", exc)

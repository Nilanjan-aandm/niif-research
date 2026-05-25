import logging
import os
import time
import traceback
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

load_dotenv()

from backend.api.routes import router as api_router
from backend.api.websocket import websocket_endpoint
from backend.config import settings

# Configure logging
logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Investment Research Agent starting up...")
    logger.info(f"Azure OpenAI endpoint: {settings.AZURE_OPENAI_ENDPOINT}")
    logger.info(f"Serper API key configured: {'yes' if settings.SERPAPI_API_KEY else 'no'}")
    if settings.SERPAPI_API_KEY:
        try:
            import requests as http_requests

            resp = http_requests.post(
                "https://google.serper.dev/search",
                headers={
                    "X-API-KEY": settings.SERPAPI_API_KEY,
                    "Content-Type": "application/json",
                },
                json={"q": "test"},
                timeout=5,
            )
            if resp.status_code == 200:
                logger.info("Serper API key valid. Search is operational.")
            else:
                logger.warning(
                    f"Serper API key validation failed (HTTP {resp.status_code}). Searches may fail."
                )
        except Exception as e:
            logger.warning(f"Could not validate Serper API key: {e}")
    yield
    logger.info("Investment Research Agent shutting down...")


app = FastAPI(
    title="AI Investment Research Agent",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request logging middleware
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    method = request.method
    path = request.url.path
    query = str(request.query_params) if request.query_params else ""
    logger.info(f"→ {method} {path}{'?' + query if query else ''}")

    try:
        response = await call_next(request)
        elapsed_ms = (time.time() - start) * 1000
        logger.info(f"← {method} {path} → {response.status_code} ({elapsed_ms:.0f}ms)")
        return response
    except Exception as e:
        elapsed_ms = (time.time() - start) * 1000
        logger.error(f"← {method} {path} → 500 UNHANDLED ({elapsed_ms:.0f}ms)\n{traceback.format_exc()}")
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# REST routes
app.include_router(api_router)

# WebSocket route
app.add_api_websocket_route("/ws/{session_id}", websocket_endpoint)

# Serve built React frontend in production (Render sets RENDER=true)
_FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.isdir(_FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=_FRONTEND_DIST, html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=settings.BACKEND_PORT,
        reload=True,
    )

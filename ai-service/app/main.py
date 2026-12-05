import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_router
from app.core.handlers import register_exception_handlers
from app.api.v1.endpoints.extraction import get_predictor

app = FastAPI(
    title="Langkah Naira AI Microservice",
    description="Microservice for NLP text extraction & registration form assistance",
    version="1.0.0"
)

# Frontend memanggil lewat Backend (server ke server), jadi CORS tidak dibuka
# secara bawaan. Origin tambahan hanya bila env ALLOWED_ORIGINS diisi (pisahkan koma).
_allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

register_exception_handlers(app)

app.include_router(api_router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Langkah Naira AI Service",
        "version": "1.0.0"
    }

@app.get("/health")
def health_check():
    predictor = get_predictor()
    return {
        "status": "healthy",
        "predictor": predictor.name,
        "is_real_model": predictor.is_real_model,
    }
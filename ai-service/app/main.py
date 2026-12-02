from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_router
from app.api.v1.endpoints.extraction import get_predictor

app = FastAPI(
    title="Langkah Naira AI Microservice",
    description="Microservice for NLP text extraction & registration form assistance",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
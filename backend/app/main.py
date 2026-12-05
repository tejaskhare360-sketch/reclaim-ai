from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.routes.agent import router as agent_router

from backend.app.routes.transactions import router as transactions_router

app = FastAPI(
    title="Reclaim AI",
    description="Your personal consumer rights assistant.",
    version="1.0.0"
)

# Allow React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes
app.include_router(transactions_router)
app.include_router(agent_router)


@app.get("/")
def home():
    return {
        "message": "Reclaim AI is running!",
        "status": "online"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
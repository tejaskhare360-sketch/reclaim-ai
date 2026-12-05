from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.app.agents.reclaim_agent import run_agent

router = APIRouter(prefix="/api/agent", tags=["Agent"])


class AgentRequest(BaseModel):
    goal: str
    transactions: list[dict]


@router.post("/run")
def run_reclaim_agent(request: AgentRequest):

    if not request.goal.strip():
        raise HTTPException(
            status_code=400,
            detail="Please provide an objective."
        )

    if not request.transactions:
        raise HTTPException(
            status_code=400,
            detail="Upload transactions before using Reclaim Agent."
        )

    try:
        result = run_agent(
            request.goal,
            request.transactions
        )

        return {
            "status": "success",
            "result": result
        }

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Reclaim Agent encountered an error."
        )
import psycopg
from fastapi import APIRouter, Depends, HTTPException

from app.database import get_connection
from app.schemas import AggregateRequest, AggregateResult, HistoryEntry
from app.services import aggregation, protection

router = APIRouter(prefix="/api")


@router.post("/aggregate", response_model=AggregateResult)
def aggregate(request: AggregateRequest, conn: psycopg.Connection = Depends(get_connection)):
    config = protection.load_config(conn)
    try:
        return aggregation.run_aggregate(conn, request, config)
    except aggregation.InvalidRequest as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/queries/history", response_model=list[HistoryEntry])
def get_history(conn: psycopg.Connection = Depends(get_connection)):
    return aggregation.list_history(conn)

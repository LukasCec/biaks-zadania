import psycopg
from fastapi import APIRouter, Depends, HTTPException

from app.database import get_connection
from app.schemas import CompareRequest, CompareResult, ExperimentRecord
from app.services import experiments, inference, protection

router = APIRouter(prefix="/api")


@router.get("/experiments", response_model=list[ExperimentRecord])
def get_experiments(conn: psycopg.Connection = Depends(get_connection)):
    return experiments.list_experiments(conn)


@router.post("/experiments/compare", response_model=CompareResult)
def compare(request: CompareRequest, conn: psycopg.Connection = Depends(get_connection)):
    current = protection.load_config(conn)
    try:
        return experiments.run_comparison(conn, request.employee_id, request.mode, current)
    except inference.EmployeeNotFound as error:
        raise HTTPException(status_code=404, detail="Zamestnanec neexistuje.") from error

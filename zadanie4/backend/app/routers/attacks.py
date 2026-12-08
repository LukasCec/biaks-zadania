import psycopg
from fastapi import APIRouter, Depends, HTTPException

from app.database import get_connection
from app.schemas import AttackRequest, AttackResult
from app.services import inference, protection

router = APIRouter(prefix="/api")


@router.post("/attack/run", response_model=AttackResult)
def run_attack(request: AttackRequest, conn: psycopg.Connection = Depends(get_connection)):
    config = protection.load_config(conn)
    try:
        return inference.run_attack(conn, request.employee_id, config)
    except inference.EmployeeNotFound as error:
        raise HTTPException(status_code=404, detail="Zamestnanec neexistuje.") from error

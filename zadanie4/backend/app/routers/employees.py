import psycopg
from fastapi import APIRouter, Depends

from app.database import get_connection
from app.schemas import PublicEmployee
from app.services import employees

router = APIRouter(prefix="/api")


@router.get("/employees", response_model=list[PublicEmployee])
def get_employees(conn: psycopg.Connection = Depends(get_connection)):
    return employees.list_employees(conn)


@router.get("/departments", response_model=list[str])
def get_departments(conn: psycopg.Connection = Depends(get_connection)):
    return employees.list_departments(conn)

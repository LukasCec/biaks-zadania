import psycopg
from fastapi import APIRouter, Depends

from app.database import get_connection
from app.schemas import ProtectionConfig
from app.services import protection

router = APIRouter(prefix="/api")


@router.get("/protection", response_model=ProtectionConfig)
def get_protection(conn: psycopg.Connection = Depends(get_connection)):
    return protection.load_config(conn)


@router.put("/protection", response_model=ProtectionConfig)
def update_protection(config: ProtectionConfig, conn: psycopg.Connection = Depends(get_connection)):
    protection.save_config(conn, config)
    return protection.load_config(conn)

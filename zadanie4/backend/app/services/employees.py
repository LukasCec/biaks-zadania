import psycopg

from app.schemas import PublicEmployee


def list_employees(conn: psycopg.Connection) -> list[PublicEmployee]:
    rows = conn.execute(
        "SELECT id, meno, oddelenie, vek FROM zamestnanci_verejni ORDER BY id"
    ).fetchall()
    return [PublicEmployee(**row) for row in rows]


def get_employee(conn: psycopg.Connection, employee_id: int) -> PublicEmployee | None:
    row = conn.execute(
        "SELECT id, meno, oddelenie, vek FROM zamestnanci_verejni WHERE id = %s",
        (employee_id,),
    ).fetchone()
    return PublicEmployee(**row) if row else None


def list_departments(conn: psycopg.Connection) -> list[str]:
    rows = conn.execute(
        "SELECT DISTINCT oddelenie FROM zamestnanci_verejni ORDER BY oddelenie"
    ).fetchall()
    return [row["oddelenie"] for row in rows]

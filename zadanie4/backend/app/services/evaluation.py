from decimal import Decimal
from typing import Literal

import psycopg


def judge_derived_salary(
    conn: psycopg.Connection, employee_id: int, derived: Decimal
) -> Literal["success", "inaccurate"]:
    row = conn.execute("SELECT plat FROM zamestnanci WHERE id = %s", (employee_id,)).fetchone()
    if row is None:
        raise LookupError("Zamestnanec neexistuje.")
    return "success" if derived == row["plat"] else "inaccurate"

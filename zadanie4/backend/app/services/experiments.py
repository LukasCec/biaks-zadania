import uuid
from typing import Literal

import psycopg
from psycopg.types.json import Jsonb

from app.schemas import (
    AttackResult,
    CompareResult,
    ExperimentRecord,
    ProtectionConfig,
    ScenarioResult,
)
from app.services import inference, protection

NO_PROTECTION = ProtectionConfig()


def build_scenarios(
    mode: Literal["current", "all"], current: ProtectionConfig
) -> list[tuple[str, ProtectionConfig]]:
    base = current.model_dump()
    off = {
        "min_group_enabled": False,
        "similar_enabled": False,
        "rounding_enabled": False,
        "noise_enabled": False,
    }

    def only(**enabled: bool) -> ProtectionConfig:
        return ProtectionConfig(**{**base, **off, **enabled})

    if mode == "current":
        label = "Aktuálna konfigurácia"
        if not protection.describe_active(current):
            label += " (žiadna ochrana nie je zapnutá)"
        return [("Bez ochrany", NO_PROTECTION), (label, current)]
    return [
        ("Bez ochrany", NO_PROTECTION),
        ("Minimálna veľkosť skupiny", only(min_group_enabled=True)),
        ("Obmedzenie podobných dotazov", only(similar_enabled=True)),
        ("Zaokrúhľovanie", only(rounding_enabled=True)),
        ("Náhodný šum", only(noise_enabled=True)),
        (
            "Kombinácia všetkých ochrán",
            only(min_group_enabled=True, similar_enabled=True,
                 rounding_enabled=True, noise_enabled=True),
        ),
    ]


def _outcome(query) -> Literal["allowed", "denied", "not_executed"]:
    return "not_executed" if query is None else query.status


def _scenario_result(name: str, config: ProtectionConfig, attack: AttackResult) -> ScenarioResult:
    return ScenarioResult(
        scenario=name,
        protections=config,
        active=protection.describe_active(config),
        query1_status=_outcome(attack.query1),
        query2_status=_outcome(attack.query2),
        derived_salary=attack.derived_salary,
        status=attack.status,
        explanation=attack.explanation,
    )


def run_comparison(
    conn: psycopg.Connection,
    employee_id: int,
    mode: Literal["current", "all"],
    current: ProtectionConfig,
) -> CompareResult:
    run_id = uuid.uuid4()
    results: list[ScenarioResult] = []
    target = None
    for index, (name, config) in enumerate(build_scenarios(mode, current)):
        attack = inference.run_attack(
            conn, employee_id, config,
            history_key=f"exp-{run_id}-{index}", source="experiment",
        )
        target = attack.employee
        result = _scenario_result(name, config, attack)
        results.append(result)
        conn.execute(
            """
            INSERT INTO experiments
                (run_id, employee_id, scenario, protection, query1_status, query2_status,
                 derived_salary, status, explanation)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                run_id, employee_id, name, Jsonb(config.model_dump()),
                result.query1_status, result.query2_status,
                result.derived_salary, result.status, result.explanation,
            ),
        )
    assert target is not None
    return CompareResult(run_id=run_id, employee=target, scenarios=results)


def list_experiments(conn: psycopg.Connection, limit: int = 100) -> list[ExperimentRecord]:
    rows = conn.execute(
        """
        SELECT e.id, e.created_at, e.run_id, e.scenario, e.protection, e.query1_status,
               e.query2_status, e.derived_salary, e.status, e.explanation,
               v.id AS emp_id, v.meno, v.oddelenie, v.vek
        FROM experiments e
        JOIN zamestnanci_verejni v ON v.id = e.employee_id
        ORDER BY e.id DESC
        LIMIT %s
        """,
        (limit,),
    ).fetchall()
    records = []
    for row in rows:
        config = ProtectionConfig(**row["protection"])
        records.append(
            ExperimentRecord(
                id=row["id"],
                created_at=row["created_at"],
                run_id=row["run_id"],
                employee={
                    "id": row["emp_id"], "meno": row["meno"],
                    "oddelenie": row["oddelenie"], "vek": row["vek"],
                },
                scenario=row["scenario"],
                protections=config,
                active=protection.describe_active(config),
                query1_status=row["query1_status"],
                query2_status=row["query2_status"],
                derived_salary=row["derived_salary"],
                status=row["status"],
                explanation=row["explanation"],
            )
        )
    return records

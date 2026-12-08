from decimal import Decimal

import psycopg
from psycopg.types.json import Jsonb

from app.config import MAIN_HISTORY
from app.schemas import (
    AggregateFilters,
    AggregateRequest,
    AggregateResult,
    Aggregation,
    HistoryEntry,
    ProtectionConfig,
)
from app.services import employees, protection

_SQL_FUNCTIONS: dict[str, str] = {"COUNT": "COUNT(*)", "SUM": "SUM(plat)", "AVG": "AVG(plat)"}


class InvalidRequest(ValueError):
    pass


def build_where(filters: AggregateFilters) -> tuple[str, list[object]]:
    clauses: list[str] = []
    params: list[object] = []
    if filters.department is not None:
        clauses.append("oddelenie = %s")
        params.append(filters.department)
    if filters.min_age is not None:
        clauses.append("vek >= %s")
        params.append(filters.min_age)
    if filters.max_age is not None:
        clauses.append("vek <= %s")
        params.append(filters.max_age)
    where = f" WHERE {' AND '.join(clauses)}" if clauses else ""
    return where, params


def render_sql(aggregation: Aggregation, filters: AggregateFilters) -> str:
    parts: list[str] = []
    if filters.department is not None:
        escaped = filters.department.replace("'", "''")
        parts.append(f"oddelenie = '{escaped}'")
    if filters.min_age is not None:
        parts.append(f"vek >= {filters.min_age}")
    if filters.max_age is not None:
        parts.append(f"vek <= {filters.max_age}")
    where = f" WHERE {' AND '.join(parts)}" if parts else ""
    return f"SELECT {_SQL_FUNCTIONS[aggregation]} FROM zamestnanci{where};"


def _validate(conn: psycopg.Connection, filters: AggregateFilters) -> None:
    if filters.department is not None and filters.department not in employees.list_departments(conn):
        raise InvalidRequest("Neznáme oddelenie.")


def _fetch_group_ids(conn: psycopg.Connection, filters: AggregateFilters) -> list[int]:
    where, params = build_where(filters)
    rows = conn.execute(f"SELECT id FROM zamestnanci{where} ORDER BY id", params).fetchall()
    return [row["id"] for row in rows]


def _execute_aggregate(
    conn: psycopg.Connection, aggregation: Aggregation, filters: AggregateFilters
) -> Decimal | int | None:
    where, params = build_where(filters)
    row = conn.execute(
        f"SELECT {_SQL_FUNCTIONS[aggregation]} AS result FROM zamestnanci{where}", params
    ).fetchone()
    return row["result"]


def _load_previous_sets(conn: psycopg.Connection, history_key: str) -> list[set[int]]:
    rows = conn.execute(
        "SELECT employee_ids FROM query_history "
        "WHERE history_key = %s AND status = 'allowed' ORDER BY id",
        (history_key,),
    ).fetchall()
    return [set(row["employee_ids"]) for row in rows]


def _store_history(
    conn: psycopg.Connection,
    *,
    history_key: str,
    source: str,
    request: AggregateRequest,
    sql: str,
    status: str,
    value: Decimal | None,
    group_size: int | None,
    denial_reason: str | None,
    employee_ids: list[int] | None,
) -> None:
    conn.execute(
        """
        INSERT INTO query_history
            (history_key, source, aggregation, filters, sql_text, status,
             published_value, published_count, denial_reason, employee_ids)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::int[])
        """,
        (
            history_key,
            source,
            request.aggregation,
            Jsonb(request.filters.model_dump()),
            sql,
            status,
            value,
            group_size,
            denial_reason,
            employee_ids,
        ),
    )


def run_aggregate(
    conn: psycopg.Connection,
    request: AggregateRequest,
    config: ProtectionConfig,
    history_key: str = MAIN_HISTORY,
    source: str = "manual",
) -> AggregateResult:
    filters = request.filters
    _validate(conn, filters)
    sql = render_sql(request.aggregation, filters)

    conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (history_key,))

    ids = _fetch_group_ids(conn, filters)
    id_set = set(ids)

    denial_reason = protection.check_min_group_size(config, len(ids))
    if denial_reason is None:
        denial_reason = protection.check_similarity(
            config, id_set, _load_previous_sets(conn, history_key)
        )

    if denial_reason is not None:
        _store_history(
            conn, history_key=history_key, source=source, request=request, sql=sql,
            status="denied", value=None, group_size=None,
            denial_reason=denial_reason, employee_ids=None,
        )
        return AggregateResult(
            status="denied",
            aggregation=request.aggregation,
            filters=filters,
            sql=sql,
            protections_applied=protection.describe_active(config, request.aggregation),
            denial_reason=denial_reason,
        )

    raw = _execute_aggregate(conn, request.aggregation, filters)
    value = protection.publish_value(request.aggregation, raw, config)
    _store_history(
        conn, history_key=history_key, source=source, request=request, sql=sql,
        status="allowed", value=value, group_size=len(ids),
        denial_reason=None, employee_ids=ids,
    )
    return AggregateResult(
        status="allowed",
        aggregation=request.aggregation,
        filters=filters,
        sql=sql,
        value=value,
        group_size=len(ids),
        protections_applied=protection.describe_active(config, request.aggregation),
    )


def list_history(conn: psycopg.Connection, limit: int = 50) -> list[HistoryEntry]:
    rows = conn.execute(
        """
        SELECT id, created_at, source, aggregation, filters, sql_text AS sql, status,
               published_value AS value, published_count AS group_size, denial_reason
        FROM query_history
        WHERE history_key = %s
        ORDER BY id DESC
        LIMIT %s
        """,
        (MAIN_HISTORY, limit),
    ).fetchall()
    entries = []
    for row in rows:
        value = row["value"]
        if value is not None:
            value = int(value) if row["aggregation"] == "COUNT" else float(value)
        entries.append(HistoryEntry(**{**row, "value": value}))
    return entries

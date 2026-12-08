from dataclasses import dataclass
from decimal import Decimal

import psycopg

from app.config import MAIN_HISTORY
from app.schemas import (
    AggregateFilters,
    AggregateRequest,
    AggregateResult,
    AttackResult,
    ProtectionConfig,
    PublicEmployee,
)
from app.services import aggregation, employees, evaluation, protection

MIN_FILTER_AGE = 18
MAX_FILTER_AGE = 70


class EmployeeNotFound(LookupError):
    pass


@dataclass(frozen=True)
class IsolationPlan:
    filters_a: AggregateFilters
    filters_b: AggregateFilters
    size_a: int
    size_b: int


def _group_ids(people: list[PublicEmployee], filters: AggregateFilters) -> set[int]:
    return {
        p.id
        for p in people
        if p.oddelenie == filters.department
        and (filters.min_age is None or p.vek >= filters.min_age)
        and (filters.max_age is None or p.vek <= filters.max_age)
    }


def find_isolation_plan(
    target: PublicEmployee, people: list[PublicEmployee]
) -> IsolationPlan | None:
    colleagues = [p for p in people if p.oddelenie == target.oddelenie]
    age = target.vek
    if sum(1 for p in colleagues if p.vek == age) != 1:
        return None

    ages = sorted({p.vek for p in colleagues})
    bounds: list[tuple[int | None, int | None, int | None, int | None]] = []
    for low in [None, *[x for x in ages if x < age]]:
        bounds.append((low, age, low, age - 1))
    for high in [None, *[x for x in ages if x > age]]:
        bounds.append((age, high, age + 1, high))

    best: IsolationPlan | None = None
    best_score: tuple[int, int] = (-1, -1)
    for min_a, max_a, min_b, max_b in bounds:
        if any(
            v is not None and not MIN_FILTER_AGE <= v <= MAX_FILTER_AGE
            for v in (min_a, max_a, min_b, max_b)
        ):
            continue
        filters_a = AggregateFilters(department=target.oddelenie, min_age=min_a, max_age=max_a)
        filters_b = AggregateFilters(department=target.oddelenie, min_age=min_b, max_age=max_b)
        ids_a = _group_ids(colleagues, filters_a)
        ids_b = _group_ids(colleagues, filters_b)
        if not (target.id in ids_a and target.id not in ids_b and ids_a - ids_b == {target.id}):
            continue
        if not ids_b <= ids_a:
            continue
        score = (min(len(ids_a), len(ids_b)), len(ids_a))
        if score > best_score:
            best_score = score
            best = IsolationPlan(filters_a, filters_b, len(ids_a), len(ids_b))
    return best


def _explain(
    status: str,
    config: ProtectionConfig,
    q1: AggregateResult | None,
    q2: AggregateResult | None,
) -> str:
    if status == "not_isolable":
        return (
            "Zamestnanca nie je možné pomocou implementovanej metódy (oddelenie a vekové "
            "intervaly) jednoznačne izolovať. Iný zamestnanec v jeho oddelení má rovnaký vek "
            "alebo by hranica veku presiahla povolený rozsah, takže žiadne dve skupiny sa "
            "nelíšia práve o neho. Útok preto nebol vykonaný."
        )
    if status == "blocked":
        denied = [
            f"dotaz č. {n}: {q.denial_reason}"
            for n, q in ((1, q1), (2, q2))
            if q is not None and q.status == "denied"
        ]
        return (
            "Ochrana zamietla " + "; ".join(denied) + " "
            "Bez oboch výsledkov nemožno plat odvodiť, preto útok nebol dokončený."
        )
    if status == "success":
        text = (
            "Skupiny sa líšia práve o cieľového zamestnanca, takže rozdiel ich súčtov platov "
            "je jeho plat. Interné vyhodnotenie potvrdilo, že odvodená hodnota je správna."
        )
        if config.rounding_enabled or config.noise_enabled:
            text += (
                " Napriek zaokrúhľovaniu alebo šumu zostal odhad správny, pravdepodobne "
                "náhodou; ochrana tu neposkytla záruku."
            )
        return text
    return (
        "Odvodená hodnota sa líši od skutočného platu, pretože zverejnené súčty boli "
        "zaokrúhlené alebo zašumené. Útočník sám nevie posúdiť presnosť odhadu; túto "
        "informáciu má iba interné vyhodnotenie."
    )


def run_attack(
    conn: psycopg.Connection,
    employee_id: int,
    config: ProtectionConfig,
    history_key: str = MAIN_HISTORY,
    source: str = "attack",
) -> AttackResult:
    target = employees.get_employee(conn, employee_id)
    if target is None:
        raise EmployeeNotFound(employee_id)

    active = protection.describe_active(config)
    plan = find_isolation_plan(target, employees.list_employees(conn))
    if plan is None:
        return AttackResult(
            employee=target,
            status="not_isolable",
            query1=None,
            query2=None,
            derived_salary=None,
            explanation=_explain("not_isolable", config, None, None),
            protections_active=active,
        )

    q1 = aggregation.run_aggregate(
        conn, AggregateRequest(aggregation="SUM", filters=plan.filters_a),
        config, history_key, source,
    )
    q2 = aggregation.run_aggregate(
        conn, AggregateRequest(aggregation="SUM", filters=plan.filters_b),
        config, history_key, source,
    )

    derived: Decimal | None = None
    if q1.status == "allowed" and q2.status == "allowed" and q1.value is not None and q2.value is not None:
        derived = q1.value - q2.value
        status = evaluation.judge_derived_salary(conn, employee_id, derived)
    else:
        status = "blocked"

    return AttackResult(
        employee=target,
        status=status,
        query1=q1,
        query2=q2,
        derived_salary=derived,
        explanation=_explain(status, config, q1, q2),
        protections_active=active,
    )

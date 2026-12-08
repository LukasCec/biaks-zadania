from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    StrictBool,
    StrictInt,
    field_serializer,
    model_validator,
)

Aggregation = Literal["COUNT", "SUM", "AVG"]
AttackStatus = Literal["success", "inaccurate", "blocked", "not_isolable"]
QueryStatus = Literal["allowed", "denied"]
Age = Annotated[int, Field(strict=True, ge=18, le=70)]

Money = Annotated[Decimal, PlainSerializer(lambda v: float(v), return_type=float)]


class StrictModel(BaseModel):

    model_config = ConfigDict(extra="forbid")


class AggregateFilters(StrictModel):
    department: str | None = Field(default=None, min_length=1, max_length=100)
    min_age: Age | None = None
    max_age: Age | None = None

    @model_validator(mode="after")
    def check_age_range(self) -> "AggregateFilters":
        if (
            self.min_age is not None
            and self.max_age is not None
            and self.min_age > self.max_age
        ):
            raise ValueError("Minimálny vek nesmie byť väčší ako maximálny vek.")
        return self


class AggregateRequest(StrictModel):
    aggregation: Aggregation
    filters: AggregateFilters = Field(default_factory=AggregateFilters)


class AggregateResult(BaseModel):
    status: QueryStatus
    aggregation: Aggregation
    filters: AggregateFilters
    sql: str
    value: Decimal | None = None
    group_size: int | None = None
    protections_applied: list[str] = []
    denial_reason: str | None = None

    @field_serializer("value")
    def serialize_value(self, value: Decimal | None) -> int | float | None:
        if value is None:
            return None
        return int(value) if self.aggregation == "COUNT" else float(value)


class PublicEmployee(BaseModel):
    id: int
    meno: str
    oddelenie: str
    vek: int


class ProtectionConfig(StrictModel):
    min_group_enabled: StrictBool = False
    min_group_size: StrictInt = Field(default=5, ge=2, le=20)
    similar_enabled: StrictBool = False
    similar_limit: StrictInt = Field(default=1, ge=1, le=5)
    rounding_enabled: StrictBool = False
    rounding_step: Literal[100, 250, 500, 1000] = 500
    noise_enabled: StrictBool = False
    noise_amplitude: StrictInt = Field(default=500, ge=1, le=5000)


class HistoryEntry(BaseModel):
    id: int
    created_at: datetime
    source: Literal["manual", "attack", "experiment"]
    aggregation: Aggregation
    filters: dict
    sql: str
    status: QueryStatus
    value: int | float | None
    group_size: int | None
    denial_reason: str | None


class AttackRequest(StrictModel):
    employee_id: StrictInt = Field(ge=1)


class AttackResult(BaseModel):
    employee: PublicEmployee
    status: AttackStatus
    query1: AggregateResult | None
    query2: AggregateResult | None
    derived_salary: Money | None
    explanation: str
    protections_active: list[str]


QueryOutcome = Literal["allowed", "denied", "not_executed"]


class ScenarioResult(BaseModel):
    scenario: str
    protections: ProtectionConfig
    active: list[str]
    query1_status: QueryOutcome
    query2_status: QueryOutcome
    derived_salary: Money | None
    status: AttackStatus
    explanation: str


class ExperimentRecord(ScenarioResult):
    id: int
    created_at: datetime
    run_id: UUID
    employee: PublicEmployee


class CompareRequest(StrictModel):
    employee_id: StrictInt = Field(ge=1)
    mode: Literal["current", "all"] = "current"


class CompareResult(BaseModel):
    run_id: UUID
    employee: PublicEmployee
    scenarios: list[ScenarioResult]

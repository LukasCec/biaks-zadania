import random
from collections.abc import Iterable
from decimal import ROUND_HALF_UP, Decimal

import psycopg

from app.schemas import Aggregation, ProtectionConfig

CENT = Decimal("0.01")
_COLUMNS = (
    "min_group_enabled, min_group_size, similar_enabled, similar_limit, "
    "rounding_enabled, rounding_step, noise_enabled, noise_amplitude"
)

_system_rng = random.SystemRandom()


def load_config(conn: psycopg.Connection) -> ProtectionConfig:
    row = conn.execute(f"SELECT {_COLUMNS} FROM protection_settings WHERE id = 1").fetchone()
    return ProtectionConfig(**row)


def save_config(conn: psycopg.Connection, config: ProtectionConfig) -> None:
    conn.execute(
        """
        UPDATE protection_settings SET
            min_group_enabled = %(min_group_enabled)s,
            min_group_size = %(min_group_size)s,
            similar_enabled = %(similar_enabled)s,
            similar_limit = %(similar_limit)s,
            rounding_enabled = %(rounding_enabled)s,
            rounding_step = %(rounding_step)s,
            noise_enabled = %(noise_enabled)s,
            noise_amplitude = %(noise_amplitude)s
        WHERE id = 1
        """,
        config.model_dump(),
    )


def describe_active(config: ProtectionConfig, aggregation: Aggregation | None = None) -> list[str]:
    money_applies = aggregation != "COUNT"
    labels: list[str] = []
    if config.min_group_enabled:
        labels.append(f"Minimálna veľkosť skupiny (k = {config.min_group_size})")
    if config.similar_enabled:
        labels.append(f"Obmedzenie podobných dotazov (limit rozdielu = {config.similar_limit})")
    if config.rounding_enabled and money_applies:
        labels.append(f"Zaokrúhľovanie na násobky {config.rounding_step} €")
    if config.noise_enabled and money_applies:
        labels.append(f"Náhodný šum (±{config.noise_amplitude} €)")
    return labels


def check_min_group_size(config: ProtectionConfig, group_size: int) -> str | None:
    if config.min_group_enabled and group_size < config.min_group_size:
        return (
            "Skupina je menšia než minimálna povolená veľkosť "
            f"(k = {config.min_group_size})."
        )
    return None


def check_similarity(
    config: ProtectionConfig, current_ids: set[int], previous_sets: Iterable[set[int]]
) -> str | None:
    if not config.similar_enabled:
        return None
    for previous_ids in previous_sets:
        difference = len(previous_ids.symmetric_difference(current_ids))
        if 0 < difference <= config.similar_limit:
            return (
                "Dotaz sa príliš podobá na niektorý z predchádzajúcich povolených dotazov "
                "(množiny zamestnancov sa líšia o veľmi málo záznamov)."
            )
    return None


def round_to_multiple(value: Decimal, step: int) -> Decimal:
    return (value / step).quantize(Decimal(1), rounding=ROUND_HALF_UP) * step


def add_noise(
    value: Decimal, amplitude: int, rng: random.Random | None = None
) -> Decimal:
    generator = rng or _system_rng
    cents = generator.randint(-amplitude * 100, amplitude * 100)
    noisy = value + Decimal(cents) / 100
    return max(Decimal(0), noisy).quantize(CENT)


def publish_value(
    aggregation: Aggregation,
    raw: Decimal | int | None,
    config: ProtectionConfig,
    rng: random.Random | None = None,
) -> Decimal | None:
    if raw is None:
        return None
    if aggregation == "COUNT":
        return Decimal(raw)
    value = Decimal(raw).quantize(CENT, rounding=ROUND_HALF_UP)
    if config.rounding_enabled:
        value = round_to_multiple(value, config.rounding_step)
    if config.noise_enabled:
        value = add_noise(value, config.noise_amplitude, rng)
    return value

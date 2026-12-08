import os

MAIN_HISTORY = "main"


def database_url() -> str:
    return os.environ.get(
        "DATABASE_URL", "postgresql://inference:inference@database:5432/inference"
    )

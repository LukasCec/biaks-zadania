import psycopg
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.database import get_connection
from app.routers import aggregates, attacks, employees, experiments, protection

app = FastAPI(
    title="Simulácia inferenčného útoku",
    description="Vzdelávací simulátor diferenčného útoku na agregačné dotazy (iba syntetické dáta).",
)

for module in (employees, aggregates, attacks, protection, experiments):
    app.include_router(module.router)


@app.get("/api/health")
def health(conn: psycopg.Connection = Depends(get_connection)):
    conn.execute("SELECT 1")
    return {"status": "ok"}


@app.exception_handler(RequestValidationError)
async def handle_validation_error(request: Request, exc: RequestValidationError):
    errors = [
        {"field": ".".join(str(part) for part in e["loc"] if part != "body"), "message": e["msg"]}
        for e in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Požiadavka obsahuje neplatné alebo nepovolené hodnoty.",
            "errors": errors,
        },
    )


@app.exception_handler(psycopg.OperationalError)
async def handle_database_unavailable(request: Request, exc: psycopg.OperationalError):
    return JSONResponse(status_code=503, content={"detail": "Databáza je dočasne nedostupná."})

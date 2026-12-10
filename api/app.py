from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
import pymysql

load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

logger = logging.getLogger("panipuri_api")

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "*").split(",")
    if origin.strip()
]

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "127.0.0.1"),
    "port": int(os.getenv("DB_PORT", "3306")),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "panipuri_db"),
    "cursorclass": pymysql.cursors.DictCursor,
    "connect_timeout": 5,
}

FLAVOUR_FIELDS = (
    ("Meetha", "meetha_count", "meetha_status"),
    ("Khajur Imli", "khajur_imli_count", "khajur_imli_status"),
    ("Pudina", "pudina_count", "pudina_status"),
    ("Hing", "hing_count", "hing_status"),
    ("Lemon", "lemon_count", "lemon_status"),
)

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS puri_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    meetha_count INT NOT NULL DEFAULT 0,
    meetha_status BOOLEAN NULL,
    khajur_imli_count INT NOT NULL DEFAULT 0,
    khajur_imli_status BOOLEAN NULL,
    pudina_count INT NOT NULL DEFAULT 0,
    pudina_status BOOLEAN NULL,
    hing_count INT NOT NULL DEFAULT 0,
    hing_status BOOLEAN NULL,
    lemon_count INT NOT NULL DEFAULT 0,
    lemon_status BOOLEAN NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at)
)
"""


def get_conn(include_db: bool = True):
    """Open a PyMySQL connection using DB_CONFIG."""
    cfg = dict(DB_CONFIG)
    if not include_db:
        cfg.pop("database", None)
    return pymysql.connect(**cfg)


def init_db() -> None:
    """Ensure the configured database and puri_logs table exist."""
    db_name = DB_CONFIG["database"]
    conn = get_conn(include_db=False)
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            cursor.execute(f"USE `{db_name}`")
            cursor.execute(CREATE_TABLE_SQL)
        conn.commit()
    finally:
        conn.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        init_db()
        logger.info("MySQL database '%s' initialized.", DB_CONFIG["database"])
    except pymysql.MySQLError as exc:
        logger.warning(
            "Could not initialize MySQL on startup (%s). "
            "API started; DB endpoints will retry on request.",
            exc,
        )
    yield


app = FastAPI(title="Pani Puri Tracker API", version="1.0.0", lifespan=lifespan)

# Allow React frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
):
    """Return a concise JSON validation error message."""
    messages = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        msg = err.get("msg", "Invalid value")
        messages.append(f"{loc}: {msg}" if loc else msg)
    detail = "; ".join(messages) if messages else "Invalid request payload."
    return JSONResponse(status_code=422, content={"detail": detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    """Catch unexpected server errors and return clean JSON."""
    logger.exception("Unhandled error in API: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please check server logs."},
    )


class PuriPayload(BaseModel):
    meetha_count: int = Field(0, ge=0, le=100)
    meetha_status: Optional[bool] = True
    khajur_imli_count: int = Field(0, ge=0, le=100)
    khajur_imli_status: Optional[bool] = True
    pudina_count: int = Field(0, ge=0, le=100)
    pudina_status: Optional[bool] = True
    hing_count: int = Field(0, ge=0, le=100)
    hing_status: Optional[bool] = True
    lemon_count: int = Field(0, ge=0, le=100)
    lemon_status: Optional[bool] = True


def aggregate_puris(rows: list[dict]) -> dict:
    """Aggregate raw rows into frontend dashboard stats and histogram buckets."""
    stats = {
        label: {
            "flavour": label,
            "entries": 0,
            "total_consumed": 0,
            "likes": 0,
            "dislikes": 0,
        }
        for label, _, _ in FLAVOUR_FIELDS
    }
    buckets = [
        {"label": "1–5", "min": 1, "max": 5, "count": 0},
        {"label": "6–10", "min": 6, "max": 10, "count": 0},
        {"label": "11–15", "min": 11, "max": 15, "count": 0},
        {"label": "16+", "min": 16, "max": 10**9, "count": 0},
    ]

    total_puris = 0
    for row in rows:
        row_total = 0
        for label, count_col, status_col in FLAVOUR_FIELDS:
            count = int(row[count_col] or 0)
            if count > 0:
                row_total += count
                stats[label]["entries"] += 1
                stats[label]["total_consumed"] += count
                if row[status_col] is True or row[status_col] == 1:
                    stats[label]["likes"] += 1
                elif row[status_col] is False or row[status_col] == 0:
                    stats[label]["dislikes"] += 1

        total_puris += row_total
        for bucket in buckets:
            if bucket["min"] <= row_total <= bucket["max"]:
                bucket["count"] += 1
                break

    flavour_list = list(stats.values())
    highest = (
        max(flavour_list, key=lambda x: x["total_consumed"]) if rows else None
    )
    lowest = (
        min(flavour_list, key=lambda x: x["total_consumed"]) if rows else None
    )

    return {
        "total_entries": len(rows),
        "total_puris": total_puris,
        "highest_consumed": highest,
        "lowest_consumed": lowest,
        "flavour_stats": flavour_list,
        "plate_size_distribution": [
            {"label": b["label"], "count": b["count"]} for b in buckets
        ],
    }


def normalize_status(count: int, status: Optional[bool]) -> Optional[bool]:
    """Return None when count is 0 so unused flavours do not skew votes."""
    if count <= 0:
        return None
    return True if status is None else bool(status)


@app.get("/puris")
def get_puris():
    """Return aggregated counts, flavour breakdown, and histogram buckets from MySQL."""
    conn = None
    try:
        conn = get_conn()
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    meetha_count, meetha_status,
                    khajur_imli_count, khajur_imli_status,
                    pudina_count, pudina_status,
                    hing_count, hing_status,
                    lemon_count, lemon_status
                FROM puri_logs
                """
            )
            rows = cursor.fetchall()
        return aggregate_puris(rows)
    except pymysql.MySQLError as exc:
        logger.error("Failed to fetch puri stats from MySQL: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Database unavailable. Please check MySQL connection.",
        ) from exc
    finally:
        if conn is not None:
            conn.close()


@app.post("/puris", status_code=201)
def add_puris(payload: PuriPayload):
    """Save all 5 puri counts and statuses as one entry row in MySQL."""
    total = (
        payload.meetha_count
        + payload.khajur_imli_count
        + payload.pudina_count
        + payload.hing_count
        + payload.lemon_count
    )
    if total == 0:
        raise HTTPException(
            status_code=400,
            detail="At least one puri count must be greater than 0.",
        )

    meetha_status = normalize_status(payload.meetha_count, payload.meetha_status)
    khajur_imli_status = normalize_status(
        payload.khajur_imli_count, payload.khajur_imli_status
    )
    pudina_status = normalize_status(payload.pudina_count, payload.pudina_status)
    hing_status = normalize_status(payload.hing_count, payload.hing_status)
    lemon_status = normalize_status(payload.lemon_count, payload.lemon_status)

    conn = None
    try:
        conn = get_conn()
        with conn.cursor() as cursor:
            sql = """
            INSERT INTO puri_logs (
                meetha_count, meetha_status,
                khajur_imli_count, khajur_imli_status,
                pudina_count, pudina_status,
                hing_count, hing_status,
                lemon_count, lemon_status
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(
                sql,
                (
                    payload.meetha_count,
                    meetha_status,
                    payload.khajur_imli_count,
                    khajur_imli_status,
                    payload.pudina_count,
                    pudina_status,
                    payload.hing_count,
                    hing_status,
                    payload.lemon_count,
                    lemon_status,
                ),
            )
            new_id = cursor.lastrowid
        conn.commit()
        return {"id": new_id, "total_puris": total, "message": "Logged!"}
    except pymysql.MySQLError as exc:
        if conn is not None:
            conn.rollback()
        logger.error("Failed to insert puri entry into MySQL: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Database unavailable. Could not save entry.",
        ) from exc
    finally:
        if conn is not None:
            conn.close()

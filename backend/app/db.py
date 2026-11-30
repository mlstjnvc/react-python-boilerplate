from functools import lru_cache

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.config import get_settings


@lru_cache
def get_engine() -> Engine:
    """Return a shared SQLAlchemy engine. Connections are created lazily on first use."""
    return create_engine(get_settings().database_url, pool_pre_ping=True)


def database_is_reachable() -> bool:
    """Run a trivial query to check that the database accepts connections."""
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        return False
    return True

from collections.abc import Generator

from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.orm import Session, sessionmaker

from ba_chatbot.core.config import settings
from ba_chatbot.db.base import Base

connect_args = {}
if settings.database_url.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _ensure_products_column() -> None:
    insp = inspect(engine)
    if not insp.has_table("documents"):
        return
    cols = {c["name"] for c in insp.get_columns("documents")}
    if "products" in cols:
        return
    is_sqlite = settings.database_url.startswith("sqlite")
    ddl = "ALTER TABLE documents ADD COLUMN products TEXT" if is_sqlite else "ALTER TABLE documents ADD COLUMN products JSON"
    with engine.begin() as conn:
        conn.execute(text(ddl))


def _backfill_products_from_legacy() -> None:
    from ba_chatbot.db.models import Document
    from ba_chatbot.services.products import effective_products, parse_product_areas

    with SessionLocal() as s:
        dirty = False
        for d in s.scalars(select(Document)).all():
            if not (isinstance(d.products, list) and len(d.products) > 0):
                legacy = (d.product or "").strip()
                if legacy:
                    d.products = parse_product_areas(legacy)
                    dirty = True
            plist = effective_products(d)
            joined = ", ".join(plist) if plist else None
            if d.product != joined:
                d.product = joined
                dirty = True
        if dirty:
            s.commit()


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    _ensure_products_column()
    _backfill_products_from_legacy()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

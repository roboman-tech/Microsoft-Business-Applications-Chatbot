"""Build document context strings for the LLM from DB state."""

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ba_chatbot.core.config import settings
from ba_chatbot.db.models import Document, DocumentVersion
from ba_chatbot.services.products import effective_products


def _doc_matches_product_filters(doc: Document, product_filters: list[str] | None) -> bool:
    if not product_filters or not any(str(f).strip() for f in product_filters):
        return True
    fset = {str(f).strip().casefold() for f in product_filters if str(f).strip()}
    dprods = effective_products(doc)
    if not dprods:
        return False
    dset = {p.casefold() for p in dprods}
    return not fset.isdisjoint(dset)


def latest_version_per_document(
    db: Session,
    document_ids: list[int] | None,
    product_filters: list[str] | None = None,
) -> list[DocumentVersion]:
    q = select(Document).options(selectinload(Document.versions))
    if document_ids:
        q = q.where(Document.id.in_(document_ids))
    docs = db.scalars(q).unique().all()
    out: list[DocumentVersion] = []
    for d in docs:
        if not d.versions:
            continue
        if not _doc_matches_product_filters(d, product_filters):
            continue
        latest = max(d.versions, key=lambda v: (v.version_seq, v.id))
        out.append(latest)
    return out


def build_context_block(versions: list[DocumentVersion]) -> tuple[str, list[dict]]:
    """Returns (context_text, source metadata for the response)."""
    parts: list[str] = []
    sources: list[dict] = []
    budget = settings.max_context_chars
    used = 0

    for v in versions:
        doc = v.document
        header = f"### Source title: {doc.title}\n"
        areas = effective_products(doc)
        if areas:
            header += "Coverage areas (products): " + ", ".join(areas) + "\n"
        elif doc.product:
            header += f"Coverage areas: {doc.product}\n"
        if v.version_label:
            header += f"Release / version label: {v.version_label}\n"
        header += f"Reference name: {v.original_filename} (revision {v.version_seq})\n\n"

        body = v.extracted_text or ""
        block = header + body
        if used + len(block) > budget:
            remaining = max(0, budget - used)
            if remaining < 200:
                break
            block = block[:remaining] + "\n\n[... trimmed for length ...]"
        parts.append(block)
        sources.append(
            {
                "document_id": doc.id,
                "document_title": doc.title,
                "products": areas,
                "version_id": v.id,
                "version_label": v.version_label,
                "filename": v.original_filename,
            }
        )
        used += len(block)
        if used >= budget:
            break

    return "\n\n---\n\n".join(parts), sources

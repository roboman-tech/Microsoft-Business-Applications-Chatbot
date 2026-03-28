import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ba_chatbot.core.config import settings
from ba_chatbot.db.models import Document, DocumentVersion
from ba_chatbot.db.session import get_db
from ba_chatbot.schemas import (
    DeleteDocumentsRequest,
    DeleteDocumentsResult,
    DocumentDetail,
    DocumentSummary,
    DocumentVersionOut,
)
from ba_chatbot.services.extraction import extract_text
from ba_chatbot.services.product_detection import detect_products_from_text
from ba_chatbot.services.products import (
    effective_products,
    merge_product_lists,
    parse_product_areas,
)

router = APIRouter(prefix="/api/documents", tags=["documents"])

_MAX_BYTES = settings.max_upload_mb * 1024 * 1024


def _summary_row(d: Document, latest: DocumentVersion | None) -> DocumentSummary:
    plist = effective_products(d)
    return DocumentSummary(
        id=d.id,
        title=d.title,
        product=", ".join(plist) if plist else None,
        products=plist,
        created_at=d.created_at,
        latest_version_id=latest.id if latest else None,
        latest_version_label=latest.version_label if latest else None,
        latest_uploaded_at=latest.uploaded_at if latest else None,
    )


def _preview(text: str, n: int = 400) -> str:
    t = (text or "").strip()
    if len(t) <= n:
        return t
    return t[:n] + "…"


@router.get("", response_model=list[DocumentSummary])
def list_documents(db: Session = Depends(get_db)):
    docs = db.scalars(select(Document).options(selectinload(Document.versions))).unique().all()
    result: list[DocumentSummary] = []
    for d in docs:
        if not d.versions:
            result.append(_summary_row(d, None))
            continue
        v = max(d.versions, key=lambda x: (x.version_seq, x.id))
        result.append(_summary_row(d, v))
    result.sort(key=lambda x: x.id, reverse=True)
    return result


def _unlink_version_files(versions: list[DocumentVersion]) -> None:
    for v in versions:
        path = settings.upload_dir / v.stored_filename
        if path.is_file():
            try:
                path.unlink()
            except OSError:
                pass


@router.post("/delete", response_model=DeleteDocumentsResult)
def delete_documents(body: DeleteDocumentsRequest, db: Session = Depends(get_db)):
    unique_ids = list(dict.fromkeys(body.ids))
    docs = db.scalars(
        select(Document)
        .where(Document.id.in_(unique_ids))
        .options(selectinload(Document.versions))
    ).unique().all()
    found = {d.id for d in docs}
    deleted: list[int] = []
    for d in docs:
        _unlink_version_files(list(d.versions))
        db.delete(d)
        deleted.append(d.id)
    db.commit()
    not_found = [i for i in unique_ids if i not in found]
    return DeleteDocumentsResult(deleted=sorted(deleted), not_found=sorted(not_found))


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(document_id: int, db: Session = Depends(get_db)):
    d = db.scalar(
        select(Document)
        .where(Document.id == document_id)
        .options(selectinload(Document.versions))
    )
    if not d:
        raise HTTPException(status_code=404, detail="Document not found")
    versions_sorted = sorted(d.versions, key=lambda v: (v.version_seq, v.id))
    plist = effective_products(d)
    return DocumentDetail(
        id=d.id,
        title=d.title,
        product=", ".join(plist) if plist else None,
        products=plist,
        created_at=d.created_at,
        versions=[
            DocumentVersionOut(
                id=v.id,
                document_id=v.document_id,
                version_seq=v.version_seq,
                version_label=v.version_label,
                original_filename=v.original_filename,
                mime_type=v.mime_type,
                size_bytes=v.size_bytes,
                uploaded_at=v.uploaded_at,
                text_preview=_preview(v.extracted_text),
            )
            for v in versions_sorted
        ],
    )


@router.post("", response_model=DocumentDetail)
async def upload_document(
    db: Session = Depends(get_db),
    title: str = Form(...),
    product: str = Form(""),
    products: str = Form(""),
    version_label: str = Form(""),
    document_id: str = Form(""),
    file: UploadFile = File(...),
):
    title_clean = title.strip()
    if not title_clean:
        raise HTTPException(status_code=400, detail="title is required")

    raw = await file.read()
    if len(raw) > _MAX_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"File too large (max {settings.max_upload_mb} MB).",
        )

    mime = file.content_type
    try:
        text = extract_text(file.filename or "upload", raw, mime)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e

    manual = parse_product_areas(products, product)
    auto = detect_products_from_text(text)

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    ext = ""
    if file.filename and "." in file.filename:
        ext = "." + file.filename.rsplit(".", 1)[-1].lower()[:12]
    stored_name = f"{uuid.uuid4().hex}{ext}"
    path = settings.upload_dir / stored_name
    path.write_bytes(raw)

    doc: Document
    if document_id.strip().isdigit():
        pid = int(document_id.strip())
        doc = db.get(Document, pid)
        if not doc:
            raise HTTPException(status_code=404, detail="document_id not found")
        max_seq = db.scalar(
            select(func.max(DocumentVersion.version_seq)).where(DocumentVersion.document_id == doc.id)
        )
        seq = (max_seq or 0) + 1
        plist = merge_product_lists(manual, auto, effective_products(doc))
    else:
        doc = Document(title=title_clean)
        db.add(doc)
        db.flush()
        seq = 1
        plist = merge_product_lists(manual, auto)

    if plist:
        doc.products = plist
        doc.product = ", ".join(plist)

    ver = DocumentVersion(
        document_id=doc.id,
        version_seq=seq,
        version_label=version_label.strip() or None,
        original_filename=file.filename or stored_name,
        stored_filename=stored_name,
        mime_type=mime,
        size_bytes=len(raw),
        extracted_text=text,
        uploaded_at=datetime.now(timezone.utc),
    )
    db.add(ver)
    db.commit()
    return get_document(doc.id, db)

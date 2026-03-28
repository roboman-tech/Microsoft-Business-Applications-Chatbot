from datetime import datetime

from pydantic import BaseModel, Field


class DocumentSummary(BaseModel):
    id: int
    title: str
    product: str | None
    products: list[str] = Field(default_factory=list)
    created_at: datetime
    latest_version_id: int | None
    latest_version_label: str | None
    latest_uploaded_at: datetime | None


class DocumentVersionOut(BaseModel):
    id: int
    document_id: int
    version_seq: int
    version_label: str | None
    original_filename: str
    mime_type: str | None
    size_bytes: int
    uploaded_at: datetime
    text_preview: str


class DocumentDetail(BaseModel):
    id: int
    title: str
    product: str | None
    products: list[str] = Field(default_factory=list)
    created_at: datetime
    versions: list[DocumentVersionOut]


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=16_000)
    document_ids: list[int] | None = Field(
        default=None,
        description="If set, only latest version of these documents are used as context.",
    )
    product_filters: list[str] | None = Field(
        default=None,
        description="If set, only documents tagged with at least one of these products/areas (case-insensitive match).",
    )


class ChatResponse(BaseModel):
    answer: str
    sources: list[dict] = Field(default_factory=list)
    error: str | None = None


class DeleteDocumentsRequest(BaseModel):
    ids: list[int] = Field(..., min_length=1)


class DeleteDocumentsResult(BaseModel):
    deleted: list[int]
    not_found: list[int]

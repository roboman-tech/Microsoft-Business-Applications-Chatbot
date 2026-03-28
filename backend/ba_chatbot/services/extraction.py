"""Extract plain text from PDF, Word, and Excel uploads."""

from io import BytesIO


def extract_text(filename: str, data: bytes, mime_type: str | None) -> str:
    name = (filename or "").lower()
    mt = (mime_type or "").lower()

    if name.endswith(".pdf") or "pdf" in mt:
        return _pdf_text(data)
    if name.endswith(".docx") or "wordprocessingml" in mt or "officedocument.wordprocessingml" in mt:
        return _docx_text(data)
    if name.endswith(".xlsx") or "spreadsheetml" in mt:
        return _xlsx_text(data)
    if name.endswith(".txt") or mt.startswith("text/"):
        return data.decode("utf-8", errors="replace")

    raise ValueError(
        "Unsupported file type. Use PDF, DOCX, XLSX, or TXT."
    )


def _pdf_text(data: bytes) -> str:
    import fitz  # PyMuPDF

    doc = fitz.open(stream=data, filetype="pdf")
    parts: list[str] = []
    try:
        for page in doc:
            parts.append(page.get_text() or "")
    finally:
        doc.close()
    return "\n\n".join(p.strip() for p in parts if p.strip())


def _docx_text(data: bytes) -> str:
    from docx import Document

    d = Document(BytesIO(data))
    return "\n\n".join(p.text for p in d.paragraphs if p.text.strip())


def _xlsx_text(data: bytes) -> str:
    from openpyxl import load_workbook

    wb = load_workbook(BytesIO(data), read_only=True, data_only=True)
    lines: list[str] = []
    try:
        for sheet in wb.worksheets:
            lines.append(f"## Sheet: {sheet.title}")
            for row in sheet.iter_rows(values_only=True):
                cells = [str(c) if c is not None else "" for c in row]
                if any(x.strip() for x in cells):
                    lines.append("\t".join(cells))
    finally:
        wb.close()
    return "\n".join(lines)

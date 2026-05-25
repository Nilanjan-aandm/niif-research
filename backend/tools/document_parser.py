import io
import logging

import openpyxl
import pdfplumber
from docx import Document

from backend.config import settings
from backend.models.state import UploadedDoc

logger = logging.getLogger(__name__)

MAX_CONTENT_CHARS = 40_000  # ~10K tokens


def parse_pdf(file_bytes: bytes) -> str:
    """Extract text from a PDF file."""
    text_parts = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
    return "\n\n".join(text_parts)


def parse_docx(file_bytes: bytes) -> str:
    """Extract text from a DOCX file."""
    doc = Document(io.BytesIO(file_bytes))
    return "\n\n".join(p.text for p in doc.paragraphs if p.text.strip())


def parse_xlsx(file_bytes: bytes) -> str:
    """Extract text from an XLSX file as tab-separated values."""
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
    text_parts = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        text_parts.append(f"--- Sheet: {sheet_name} ---")
        for row in ws.iter_rows(values_only=True):
            cells = [str(c) if c is not None else "" for c in row]
            text_parts.append("\t".join(cells))

    wb.close()
    return "\n".join(text_parts)


PARSERS = {
    ".pdf": parse_pdf,
    ".docx": parse_docx,
    ".xlsx": parse_xlsx,
}


def validate_upload(filename: str, file_size: int) -> tuple[bool, str]:
    """Validate file type and size. Returns (is_valid, error_message)."""
    ext = _get_extension(filename)
    if ext not in PARSERS:
        return False, f"Unsupported file type: {ext}. Allowed: .pdf, .docx, .xlsx"

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if file_size > max_bytes:
        return False, f"File too large: {file_size / 1024 / 1024:.1f}MB. Max: {settings.MAX_UPLOAD_SIZE_MB}MB"

    return True, ""


def parse_document(filename: str, file_bytes: bytes) -> UploadedDoc:
    """Parse a document and return an UploadedDoc dict."""
    ext = _get_extension(filename)
    parser = PARSERS.get(ext)

    if not parser:
        raise ValueError(f"Unsupported file type: {ext}")

    try:
        content = parser(file_bytes)
    except Exception as e:
        logger.error(f"Failed to parse {filename}: {e}")
        raise ValueError(f"Failed to parse {filename}: {e}")

    # Truncate if too long
    if len(content) > MAX_CONTENT_CHARS:
        content = content[:MAX_CONTENT_CHARS] + "\n\n[Document truncated due to length]"

    return UploadedDoc(
        filename=filename,
        content=content,
        doc_type=ext.lstrip("."),
    )


def _get_extension(filename: str) -> str:
    """Get lowercase file extension."""
    dot_idx = filename.rfind(".")
    if dot_idx == -1:
        return ""
    return filename[dot_idx:].lower()

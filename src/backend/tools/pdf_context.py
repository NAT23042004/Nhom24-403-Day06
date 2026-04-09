from io import BytesIO

from pypdf import PdfReader


def extract_text_from_pdf_bytes(pdf_bytes: bytes, max_chars: int = 15000) -> str:
    reader = PdfReader(BytesIO(pdf_bytes))

    chunks = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            cleaned = " ".join(page_text.replace("\x00", " ").split())
            chunks.append(cleaned)

    full_text = "\n".join(chunks).strip()
    if not full_text:
        raise ValueError("Khong trich xuat duoc noi dung tu file PDF.")

    if len(full_text) > max_chars:
        return full_text[:max_chars] + "\n...[TRUNCATED]"
    return full_text

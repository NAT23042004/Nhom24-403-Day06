from threading import Lock
from typing import Dict, Tuple


_LOCK = Lock()
_UPLOADED_CONTEXTS: Dict[Tuple[str, str], str] = {}

_HARD_CODED_CONTEXTS: Dict[Tuple[str, str], str] = {
    (
        "10",
        "toan",
    ): (
        "Toan 10 - Noi dung cot loi: Ham so bac hai y=ax^2+bx+c (a!=0), dinh parabol x=-b/(2a), "
        "dinh co tung do y=f(-b/(2a)); biet bien doi bieu thuc, phuong trinh, bat phuong trinh co ban. "
        "Khi giai bai, uu tien xac dinh du kien, cong thuc lien quan, va kiem tra dieu kien xac dinh."
    ),
    (
        "10",
        "vat-ly",
    ): (
        "Vat ly 10 - Noi dung cot loi: Dinh luat II Newton F=ma, phan tich luc, chuyen dong thang bien doi deu, "
        "cac buoc: ve so do luc, chon chieu duong, lap phuong trinh dong luc hoc, tinh toan va doi chieu don vi."
    ),
}


def _normalize_grade(grade: str) -> str:
    return str(grade).strip()


def _normalize_subject(subject: str) -> str:
    return str(subject).strip().lower()


def set_uploaded_context(grade: str, subject: str, context_text: str) -> None:
    key = (_normalize_grade(grade), _normalize_subject(subject))
    with _LOCK:
        _UPLOADED_CONTEXTS[key] = context_text.strip()


def get_learning_context(grade: str, subject: str) -> str:
    key = (_normalize_grade(grade), _normalize_subject(subject))

    with _LOCK:
        uploaded = _UPLOADED_CONTEXTS.get(key)
    if uploaded:
        return uploaded

    if key in _HARD_CODED_CONTEXTS:
        return _HARD_CODED_CONTEXTS[key]

    subject_only_match = [v for (g, s), v in _HARD_CODED_CONTEXTS.items() if s == key[1]]
    if subject_only_match:
        return subject_only_match[0]

    return (
        "Khong co tai lieu chi tiet da nap cho mon/lop nay. "
        "Hay yeu cau hoc sinh cung cap de bai ro rang, sau do huong dan theo Socratic va khong dua dap an truc tiep."
    )

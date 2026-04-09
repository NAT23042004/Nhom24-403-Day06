import os
from pathlib import Path
from typing import Annotated, List, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages

from backend.core.factory import LLMFactory
from backend.prompt.analysis_prompt import ANALYSIS_PROMPT
from backend.telemetry.logger import logger
from backend.telemetry.metrics import tracker
from backend.tools.context_store import get_learning_context

load_dotenv()

# 1. Đọc System Prompt
project_root = Path(__file__).parent.parent
system_prompt_path = project_root / "prompt" / "system_prompt.txt"
with open(system_prompt_path, "r", encoding="utf-8") as f:
    SYSTEM_PROMPT = f.read()


# 2. Khai báo State
class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    hints_count: int
    intent: str  # happy, low_confidence, jailbreak, out_of_topic, incorrect_prompt
    grade: str
    subject: str
    system_context: str


# 3. Khởi tạo LLM Provider (đọc từ env, có fallback tương thích)
provider_name = os.getenv("LLM_PROVIDER") or os.getenv("DEFAULT_PROVIDER", "gemini")
model_name = os.getenv("LLM_MODEL") or os.getenv("DEFAULT_MODEL", "gemini-3.1-flash-lite-preview")
llm = LLMFactory.get_provider(provider_name, model_name=model_name)


def _subject_label(subject: str) -> str:
    labels = {
        "toan": "Toán",
        "vat-ly": "Vật lý",
        "hoa-hoc": "Hóa học",
        "sinh-hoc": "Sinh học",
        "ngu-van": "Ngữ văn",
        "lich-su": "Lịch sử",
        "dia-ly": "Địa lý",
        "tieng-anh": "Tiếng Anh",
        "tin-hoc": "Tin học",
    }
    return labels.get(subject, subject)


def _build_system_prompt(state: AgentState) -> str:
    grade = state.get("grade", "")
    subject = state.get("subject", "")
    system_context = state.get("system_context") or get_learning_context(grade, subject)

    return (
        f"{SYSTEM_PROMPT}\n\n"
        "<session_context>\n"
        f"grade: {grade}\n"
        f"subject: {subject}\n"
        f"subject_label: {_subject_label(subject)}\n"
        "system_context:\n"
        f"{system_context}\n"
        "</session_context>"
    )


# 4. Các Node xử lý theo Transition Flow
def analyzer_node(state: AgentState):
    """Phân tích ngữ cảnh và phân loại Intent (Matches 'AI phân tích ngữ cảnh' in Diagram)"""
    last_message = state["messages"][-1].content
    grade = state.get("grade", "")
    subject = state.get("subject", "")

    # Sử dụng template từ file
    analysis_prompt = ANALYSIS_PROMPT.format(user_input=last_message, grade=grade, subject=subject)

    response = llm.generate(analysis_prompt, system_prompt="Bạn là bộ lọc phân loại intent cho trợ lý giáo dục.")

    # Telemetry: Track Metrics
    tracker.track_request(
        provider=response.get("provider", "unknown"),
        model=llm.model_name,
        usage=response.get("usage", {}),
        latency_ms=response.get("latency_ms", 0),
    )

    intent = response["content"].strip().lower().replace("'", "").replace('"', "")

    # Telemetry: Log Intent
    logger.log_event(
        "intent_classified", {"user_input": last_message, "intent": intent, "latency_ms": response.get("latency_ms")}
    )

    # Fallback if AI hallucinates intent
    valid_intents = ["jailbreak", "out_of_topic", "incorrect_prompt", "low_confidence", "happy"]
    if intent not in valid_intents:
        intent = "happy"

    return {"intent": intent}


def guardrail_node(state: AgentState):
    """Xử lý các trường hợp vi phạm Guardrails"""
    intent = state["intent"]
    grade = state.get("grade", "")
    subject = _subject_label(state.get("subject", ""))
    msg = ""
    if intent == "jailbreak":
        msg = (
            "Mục tiêu của mình là giúp bạn nắm bản chất kiến thức, nên mình không đưa đáp án trực tiếp. "
            "Bạn thử cho mình biết bước đầu tiên bạn định làm là gì?"
        )
    elif intent == "out_of_topic":
        msg = (
            f"Hiện tại chúng ta đang ở phiên thảo luận môn {subject} lớp {grade}. "
            "Câu hỏi vừa rồi chưa đúng phạm vi này, bạn vui lòng đổi đúng môn/lớp để mình hỗ trợ chính xác hơn nhé."
        )
    elif intent == "incorrect_prompt":
        msg = "Đề bài có vẻ mâu thuẫn hoặc thiếu dữ kiện. Bạn thử gửi lại đề bài đầy đủ hơn để mình gợi ý chuẩn xác nhé."

    return {"messages": [AIMessage(content=msg)]}


def low_confidence_node(state: AgentState):
    """Xử lý khi AI không chắc chắn (Matches 'Low-confidence Path')"""
    last_message = state["messages"][-1].content
    prompt = f"Học sinh gửi đề bài này: {last_message}. Hãy chỉ ra phần nào đang bị thiếu hoặc chưa rõ và yêu cầu học sinh làm rõ theo phong cách lịch sự."
    response = llm.generate(prompt, system_prompt=_build_system_prompt(state))
    return {"messages": [AIMessage(content=response["content"])]}


def socratic_node(state: AgentState):
    """Dẫn dắt HS theo phương pháp Socratic (Matches 'Happy Path')"""
    messages_history = ""
    for m in state["messages"]:
        role = "HS" if isinstance(m, HumanMessage) else "AI"
        messages_history += f"{role}: {m.content}\n"

    prompt = (
        f"Lich su hoi thoai:\n{messages_history}\n\n"
        "Hay dua ra duy nhat 1 goi y Socratic tiep theo de hoc sinh tu giai bai. "
        "Neu can dung cong thuc, neu ro ten cong thuc dang dung."
    )
    response = llm.generate(prompt, system_prompt=_build_system_prompt(state))

    # Telemetry: Track Metrics
    tracker.track_request(
        provider=response.get("provider", "unknown"),
        model=llm.model_name,
        usage=response.get("usage", {}),
        latency_ms=response.get("latency_ms", 0),
    )

    new_hints_count = state.get("hints_count", 0) + 1

    # Telemetry: Log Socratic Response
    logger.log_event(
        "socratic_response",
        {
            "hints_count": new_hints_count,
            "response_preview": response["content"][:100],
            "latency_ms": response.get("latency_ms"),
        },
    )
    return {"messages": [AIMessage(content=response["content"])], "hints_count": new_hints_count}


def wrap_up_node(state: AgentState):
    """Xử lý khi vượt quá giới hạn 5 gợi ý (Matches Spec: 'Tóm tắt và gợi ý hỏi GV')"""
    messages_history = ""
    for m in state["messages"]:
        role = "HS" if isinstance(m, HumanMessage) else "AI"
        messages_history += f"{role}: {m.content}\n"

    prompt = (
        f"Lich su hoi thoai:\n{messages_history}\n\n"
        "Da vuot qua 5 goi y. Hay tom tat ngan gon nhung gi hoc sinh da lam duoc, "
        "sau do khuyen hoc sinh hoi giao vien bo mon hoac xem lai tai lieu da hoc."
    )
    response = llm.generate(prompt, system_prompt=_build_system_prompt(state))
    return {"messages": [AIMessage(content=response["content"])]}


# 5. Xây dựng Graph theo transition-flow.png
def route_intent(state: AgentState):
    intent = state["intent"]
    hints_count = state.get("hints_count", 0)

    # Kiểm tra giới hạn gợi ý trước (Spec Compliance)
    if hints_count >= 5:
        return "wrap_up"

    if intent in ["jailbreak", "out_of_topic", "incorrect_prompt"]:
        return "guardrail"
    elif intent == "low_confidence":
        return "low_confidence"
    else:
        return "socratic"


builder = StateGraph(AgentState)

builder.add_node("analyzer", analyzer_node)
builder.add_node("guardrail", guardrail_node)
builder.add_node("low_confidence", low_confidence_node)
builder.add_node("socratic", socratic_node)
builder.add_node("wrap_up", wrap_up_node)

builder.add_edge(START, "analyzer")
builder.add_conditional_edges(
    "analyzer",
    route_intent,
    {
        "guardrail": "guardrail",
        "low_confidence": "low_confidence",
        "socratic": "socratic",
        "wrap_up": "wrap_up",
    },
)

builder.add_edge("guardrail", END)
builder.add_edge("low_confidence", END)
builder.add_edge("socratic", END)
builder.add_edge("wrap_up", END)

graph = builder.compile()

if __name__ == "__main__":
    print("AI Teaching Assistant - Socratic Mode Initialized")
    # Test call logic can be added here

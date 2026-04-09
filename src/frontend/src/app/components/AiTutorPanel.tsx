import { useState, useRef, useEffect, useCallback } from "react";
import {
  X, Send, User, Sparkles, BookOpen, Calculator, Globe, Atom,
  Plus, MessageSquare, ChevronLeft, Trash2, GraduationCap,
  FlaskConical, Pen, History as HistoryIcon, Languages, Music, Palette, Cpu,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface ChatSession {
  id: string;
  grade: string;
  subject: string;
  messages: Message[];
  hintsCount: number;
  createdAt: number;
  updatedAt: number;
}

interface SubjectContext {
  grade: string;
  subject: string;
}

interface ChatApiResponse {
  reply: string;
  intent: string;
  hints_count: number;
}

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL ?? "http://127.0.0.1:8000";

// ─── Data ────────────────────────────────────────────────────────────
const grades = [
  { id: "1", label: "Lớp 1", group: "Tiểu học" },
  { id: "2", label: "Lớp 2", group: "Tiểu học" },
  { id: "3", label: "Lớp 3", group: "Tiểu học" },
  { id: "4", label: "Lớp 4", group: "Tiểu học" },
  { id: "5", label: "Lớp 5", group: "Tiểu học" },
  { id: "6", label: "Lớp 6", group: "THCS" },
  { id: "7", label: "Lớp 7", group: "THCS" },
  { id: "8", label: "Lớp 8", group: "THCS" },
  { id: "9", label: "Lớp 9", group: "THCS" },
  { id: "10", label: "Lớp 10", group: "THPT" },
  { id: "11", label: "Lớp 11", group: "THPT" },
  { id: "12", label: "Lớp 12", group: "THPT" },
];

const subjects: { id: string; label: string; icon: React.ReactNode; color: string }[] = [
  { id: "toan", label: "Toán", icon: <Calculator size={20} />, color: "#1565c0" },
  { id: "vat-ly", label: "Vật lý", icon: <Atom size={20} />, color: "#e65100" },
  { id: "hoa-hoc", label: "Hóa học", icon: <FlaskConical size={20} />, color: "#2e7d32" },
  { id: "sinh-hoc", label: "Sinh học", icon: <Sparkles size={20} />, color: "#00838f" },
  { id: "ngu-van", label: "Ngữ văn", icon: <Pen size={20} />, color: "#6a1b9a" },
  { id: "lich-su", label: "Lịch sử", icon: <HistoryIcon size={20} />, color: "#795548" },
  { id: "dia-ly", label: "Địa lý", icon: <Globe size={20} />, color: "#00695c" },
  { id: "tieng-anh", label: "Tiếng Anh", icon: <Languages size={20} />, color: "#c62828" },
  { id: "tin-hoc", label: "Tin học", icon: <Cpu size={20} />, color: "#283593" },
  { id: "am-nhac", label: "Âm nhạc", icon: <Music size={20} />, color: "#ad1457" },
  { id: "mi-thuat", label: "Mĩ thuật", icon: <Palette size={20} />, color: "#ef6c00" },
  { id: "gdcd", label: "GDCD", icon: <BookOpen size={20} />, color: "#4527a0" },
];

const gradeGroups = ["Tiểu học", "THCS", "THPT"];

function getSubjectLabel(id: string) {
  return subjects.find((s) => s.id === id)?.label ?? id;
}
function getGradeLabel(id: string) {
  return grades.find((g) => g.id === id)?.label ?? `Lớp ${id}`;
}

function getSuggestedQuestions(ctx: SubjectContext) {
  const map: Record<string, { icon: React.ReactNode; text: string }[]> = {
    toan: [
      { icon: <Calculator size={14} />, text: "Giải phương trình bậc hai" },
      { icon: <Calculator size={14} />, text: "Tính đạo hàm và tích phân" },
      { icon: <Calculator size={14} />, text: "Bài tập hình học không gian" },
      { icon: <Calculator size={14} />, text: "Giải bất phương trình" },
    ],
    "ngu-van": [
      { icon: <Pen size={14} />, text: "Phân tích tác phẩm văn học" },
      { icon: <Pen size={14} />, text: "Viết bài nghị luận xã hội" },
      { icon: <Pen size={14} />, text: "Tóm tắt truyện ngắn" },
      { icon: <Pen size={14} />, text: "Phân tích nhân vật" },
    ],
    "vat-ly": [
      { icon: <Atom size={14} />, text: "Giải thích định luật Newton" },
      { icon: <Atom size={14} />, text: "Bài tập về dòng điện" },
      { icon: <Atom size={14} />, text: "Chuyển động ném xiên" },
      { icon: <Atom size={14} />, text: "Quang học - thấu kính" },
    ],
    "lich-su": [
      { icon: <HistoryIcon size={14} />, text: "Ôn tập lịch sử Việt Nam" },
      { icon: <HistoryIcon size={14} />, text: "Chiến dịch Điện Biên Phủ" },
      { icon: <HistoryIcon size={14} />, text: "Lịch sử thế giới hiện đại" },
      { icon: <HistoryIcon size={14} />, text: "Cách mạng tháng Tám" },
    ],
  };
  return map[ctx.subject] ?? [
    { icon: <BookOpen size={14} />, text: `Ôn tập kiến thức ${getSubjectLabel(ctx.subject)}` },
    { icon: <BookOpen size={14} />, text: `Giải bài tập ${getSubjectLabel(ctx.subject)}` },
    { icon: <BookOpen size={14} />, text: `Tóm tắt lý thuyết chương mới` },
    { icon: <BookOpen size={14} />, text: `Đề cương ôn thi ${getSubjectLabel(ctx.subject)}` },
  ];
}

// ─── Storage helpers ─────────────────────────────────────────────────
const STORAGE_KEY = "vinschool_ai_sessions";

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return parsed.map((session) => ({
      ...session,
      hintsCount: typeof session.hintsCount === "number" ? session.hintsCount : 0,
    }));
  } catch {
    return [];
  }
}

function saveSessions(sessions: ChatSession[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

// ─── Component ───────────────────────────────────────────────────────
interface AiTutorPanelProps {
  onClose: () => void;
}

type Screen = "select-grade" | "select-subject" | "chat";

export function AiTutorPanel({ onClose }: AiTutorPanelProps) {
  const [screen, setScreen] = useState<Screen>("select-grade");
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const [sessions, setSessions] = useState<ChatSession[]>(loadSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  // persist sessions
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages, isTyping]);

  // ── Actions ──────────────────────────────────────────────────────
  const startNewSession = useCallback((grade: string, subject: string) => {
    const subLabel = getSubjectLabel(subject);
    const grLabel = getGradeLabel(grade);
    const newSession: ChatSession = {
      id: Date.now().toString(),
      grade,
      subject,
      messages: [
        {
          id: "welcome",
          role: "assistant",
          content: `Xin chào! Tôi là AI Tutor chuyên môn **${subLabel} ${grLabel}** 🎓\n\nTôi đã được nạp toàn bộ tài liệu ${subLabel} ${grLabel} từ hệ thống Vinschool. Tôi có thể giúp bạn:\n\n📖 Giải thích kiến thức trong SGK\n✏️ Hướng dẫn giải bài tập\n📝 Ôn tập và tóm tắt bài học\n❓ Trả lời mọi câu hỏi về ${subLabel}\n\nHãy hỏi tôi bất cứ điều gì!`,
          timestamp: Date.now(),
        },
      ],
      hintsCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setScreen("chat");
    setShowHistory(false);
  }, []);

  const handleSelectGrade = (gradeId: string) => {
    setSelectedGrade(gradeId);
    setScreen("select-subject");
  };

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSubject(subjectId);
    if (selectedGrade) {
      startNewSession(selectedGrade, subjectId);
    }
  };

  const openSession = (session: ChatSession) => {
    setActiveSessionId(session.id);
    setSelectedGrade(session.grade);
    setSelectedSubject(session.subject);
    setScreen("chat");
    setShowHistory(false);
  };

  const deleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setScreen("select-grade");
      setSelectedGrade(null);
      setSelectedSubject(null);
    }
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || !activeSession || !selectedGrade || !selectedSubject) return;
    const sessionId = activeSession.id;
    const trimmedText = text.trim();

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: trimmedText,
      timestamp: Date.now(),
    };

    const requestMessages = [...activeSession.messages, userMsg];

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? { ...s, messages: [...s.messages, userMsg], updatedAt: Date.now() }
          : s
      )
    );
    setInput("");
    setApiError(null);
    setIsTyping(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: requestMessages.map((m) => ({ role: m.role, content: m.content })),
          grade: selectedGrade,
          subject: selectedSubject,
          hints_count: activeSession.hintsCount,
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(detail || "Backend request failed");
      }

      const data: ChatApiResponse = await response.json();
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.reply,
        timestamp: Date.now(),
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, messages: [...s.messages, aiMsg], hintsCount: data.hints_count, updatedAt: Date.now() }
            : s
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Khong ket noi duoc backend";
      setApiError("Khong ket noi duoc backend. Vui long kiem tra FastAPI server.");

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `Mình chưa thể kết nối tới backend: ${message}`,
        timestamp: Date.now(),
      };
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, messages: [...s.messages, aiMsg], updatedAt: Date.now() } : s))
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return "Hôm nay";
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return "Hôm qua";
    return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  };

  const getSessionPreview = (s: ChatSession) => {
    const lastUserMsg = [...s.messages].reverse().find((m) => m.role === "user");
    return lastUserMsg?.content.slice(0, 50) ?? "Cuộc trò chuyện mới";
  };

  // ── Render helpers ───────────────────────────────────────────────
  const renderHeader = (title: string, subtitle?: string, showBack?: boolean) => (
    <div
      className="flex items-center justify-between px-5 py-3 text-white flex-shrink-0"
      style={{ background: "linear-gradient(135deg, #1a237e 0%, #283593 100%)" }}
    >
      <div className="flex items-center gap-3">
        {showBack && (
          <button
            onClick={() => {
              if (screen === "select-subject") {
                setScreen("select-grade");
                setSelectedGrade(null);
              } else if (screen === "chat") {
                setScreen("select-grade");
                setSelectedGrade(null);
                setSelectedSubject(null);
                setActiveSessionId(null);
              }
            }}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
        )}
        <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
          <Sparkles size={16} className="text-yellow-300" />
        </div>
        <div>
          <div className="text-sm">{title}</div>
          {subtitle && (
            <div className="text-xs text-blue-200/80">{subtitle}</div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {screen === "chat" && (
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${showHistory ? "bg-white/25" : "bg-white/10 hover:bg-white/25"}`}
            title="Lịch sử chat"
          >
            <HistoryIcon size={14} />
          </button>
        )}
        {sessions.length > 0 && screen !== "chat" && (
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${showHistory ? "bg-white/25" : "bg-white/10 hover:bg-white/25"}`}
            title="Lịch sử chat"
          >
            <HistoryIcon size={14} />
          </button>
        )}
        <button
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );

  // ── History sidebar ──────────────────────────────────────────────
  const renderHistorySidebar = () => (
    <div className="w-72 border-r border-gray-200 bg-gray-50 flex flex-col h-full flex-shrink-0">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-sm text-gray-700">Lịch sử trò chuyện</h3>
        <button
          onClick={() => {
            setScreen("select-grade");
            setSelectedGrade(null);
            setSelectedSubject(null);
            setActiveSessionId(null);
            setShowHistory(false);
          }}
          className="w-7 h-7 rounded-md bg-blue-50 hover:bg-blue-100 flex items-center justify-center transition-colors text-blue-700"
          title="Cuộc trò chuyện mới"
        >
          <Plus size={14} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "thin" }}>
        {sessions.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-400">
            Chưa có cuộc trò chuyện nào
          </div>
        ) : (
          sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => openSession(s)}
              className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-white transition-colors group ${
                activeSessionId === s.id ? "bg-blue-50 border-l-2 border-l-blue-600" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ background: subjects.find((sub) => sub.id === s.subject)?.color ?? "#666" }}
                    />
                    <span className="text-xs text-gray-800 truncate">
                      {getSubjectLabel(s.subject)} {getGradeLabel(s.grade)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 truncate">{getSessionPreview(s)}</p>
                  <span className="text-xs text-gray-400">{formatDate(s.updatedAt)}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteSession(s.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );

  // ── Grade selection screen ─────────────────────────────────────
  const renderGradeSelection = () => (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <GraduationCap size={32} className="text-white" />
          </div>
          <h2 className="text-gray-900 mb-2" style={{ fontSize: "20px" }}>Chọn khối lớp của bạn</h2>
          <p className="text-sm text-gray-500">AI Tutor sẽ truy xuất tài liệu phù hợp với chương trình học của bạn</p>
        </div>

        {gradeGroups.map((group) => (
          <div key={group} className="mb-6">
            <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2 px-1">{group}</h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {grades
                .filter((g) => g.group === group)
                .map((g) => (
                  <button
                    key={g.id}
                    onClick={() => handleSelectGrade(g.id)}
                    className="px-4 py-3 rounded-xl border-2 border-gray-200 bg-white hover:border-blue-500 hover:bg-blue-50 transition-all text-sm text-gray-700 hover:text-blue-700"
                  >
                    {g.label}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // ── Subject selection screen ───────────────────────────────────
  const renderSubjectSelection = () => (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <BookOpen size={32} className="text-white" />
          </div>
          <h2 className="text-gray-900 mb-2" style={{ fontSize: "20px" }}>Chọn môn học - {getGradeLabel(selectedGrade!)}</h2>
          <p className="text-sm text-gray-500">
            AI sẽ truy xuất tài liệu môn học từ kho dữ liệu Vinschool
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {subjects.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSelectSubject(s.id)}
              className="flex flex-col items-center gap-2 px-4 py-5 rounded-xl border-2 border-gray-200 bg-white hover:shadow-md transition-all group"
              style={{ borderColor: undefined }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = s.color)}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-white transition-transform group-hover:scale-110"
                style={{ background: s.color }}
              >
                {s.icon}
              </div>
              <span className="text-sm text-gray-700">{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  // ── Chat screen ────────────────────────────────────────────────
  const suggestedQuestions = activeSession
    ? getSuggestedQuestions({ grade: activeSession.grade, subject: activeSession.subject })
    : [];

  const renderChat = () => {
    if (!activeSession) return null;
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: "thin" }}>
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Context badge */}
            <div className="flex justify-center mb-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-xs text-blue-700">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: subjects.find((s) => s.id === activeSession.subject)?.color }}
                />
                {getSubjectLabel(activeSession.subject)} {getGradeLabel(activeSession.grade)}
                <span className="text-blue-500">· Hint {activeSession.hintsCount}/5</span>
                <span className="text-blue-400">· Tài liệu Vinschool</span>
              </div>
            </div>

            {apiError && (
              <div className="max-w-3xl mx-auto">
                <div className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {apiError}
                </div>
              </div>
            )}

            {activeSession.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    msg.role === "assistant"
                      ? "bg-gradient-to-br from-blue-600 to-indigo-700"
                      : "bg-gradient-to-br from-gray-400 to-gray-500"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <Sparkles size={14} className="text-white" />
                  ) : (
                    <User size={14} className="text-white" />
                  )}
                </div>
                <div className={`max-w-[75%] flex flex-col gap-0.5 ${msg.role === "user" ? "items-end" : "items-start"}`}>
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm whitespace-pre-line leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-tr-sm"
                        : "bg-gray-100 text-gray-800 rounded-tl-sm"
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-xs text-gray-400 px-1">{formatTime(msg.timestamp)}</span>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-2.5 items-start">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center flex-shrink-0">
                  <Sparkles size={14} className="text-white" />
                </div>
                <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Suggested questions */}
        {activeSession.messages.length === 1 && (
          <div className="px-4 pb-2">
            <div className="max-w-3xl mx-auto">
              <p className="text-xs text-gray-400 mb-2">Gợi ý câu hỏi:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {suggestedQuestions.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(q.text)}
                    className="flex items-center gap-1.5 text-left px-3 py-2 rounded-lg border border-blue-100 bg-blue-50 hover:bg-blue-100 text-xs text-blue-700 transition-colors"
                  >
                    <span className="text-blue-500 flex-shrink-0">{q.icon}</span>
                    <span className="line-clamp-1">{q.text}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-gray-100 bg-white">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 bg-gray-50 rounded-xl border border-gray-200 focus-within:border-blue-400 focus-within:bg-white transition-all px-3 py-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Hỏi về ${getSubjectLabel(activeSession.subject)} ${getGradeLabel(activeSession.grade)}...`}
                rows={1}
                className="flex-1 bg-transparent text-sm text-gray-800 placeholder-gray-400 resize-none outline-none max-h-24"
                style={{ minHeight: "24px" }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim()}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-all flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: input.trim() ? "linear-gradient(135deg, #1a237e, #283593)" : "#e5e7eb" }}
              >
                <Send size={14} className={input.trim() ? "text-white" : "text-gray-400"} />
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center mt-1.5">
              AI Tutor · {getSubjectLabel(activeSession.subject)} {getGradeLabel(activeSession.grade)} · Vinschool
            </p>
          </div>
        </div>
      </div>
    );
  };

  // ── Main render ────────────────────────────────────────────────
  const headerTitle =
    screen === "select-grade"
      ? "AI Tutor"
      : screen === "select-subject"
        ? `AI Tutor · ${getGradeLabel(selectedGrade!)}`
        : `AI Tutor · ${getSubjectLabel(selectedSubject!)} ${getGradeLabel(selectedGrade!)}`;

  const headerSubtitle =
    screen === "select-grade"
      ? "Chọn khối lớp để bắt đầu"
      : screen === "select-subject"
        ? "Chọn môn học"
        : "Đang hoạt động";

  return (
    <div className="flex flex-col h-full bg-white">
      {renderHeader(headerTitle, headerSubtitle, screen !== "select-grade")}

      <div className="flex flex-1 overflow-hidden">
        {/* History sidebar */}
        {showHistory && renderHistorySidebar()}

        {/* Main content */}
        {screen === "select-grade" && renderGradeSelection()}
        {screen === "select-subject" && renderSubjectSelection()}
        {screen === "chat" && renderChat()}
      </div>
    </div>
  );
}

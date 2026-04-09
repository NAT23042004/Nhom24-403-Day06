# Kế hoạch Triển khai (Implementation Plan) - AI Teaching Assistant

Dựa trên việc đối chiếu mã nguồn Backend hiện tại (`src/backend`) và các file Specification (`01-spec.md`, `05-failure-modes.md`, `prototype-readme.md`), dưới đây là kế hoạch chi tiết để hoàn thiện Working Prototype, đảm bảo bám sát các yêu cầu cốt lõi của bài toán.

## Phân tích sự chênh lệch (Gap Analysis)

| Yêu cầu trong Specification (Spec) | Tình trạng Backend hiện tại (`agent.py`) | Hướng giải quyết (Kế hoạch sửa) |
| :--- | :--- | :--- |
| **Giới hạn bối cảnh (Context):** Học sinh phải chọn **Môn học** và **Khối lớp** trước khi chat. AI chỉ được trả lời dựa trên tài liệu môn/lớp đó. | **Thiếu hoàn toàn.** `AgentState` chỉ có `messages`, `intent`, `hints_count`. Không nhận biết được học sinh đang hỏi cho môn/lớp nào. | **Thêm `grade` và `subject`** vào `AgentState`. Inject dữ liệu Hardcoded (VD: Toán 10 thì nạp kiến thức Toán 10) vào mọi Prompt của AI. |
| **Failure Mode 3 (Out-of-Scope):** Nếu đang ở session Toán 10 mà hỏi Vật lý 10, AI phải từ chối (Out-of-topic). | Node `analyzer_node` phân loại `out_of_topic` chung chung, không có logic so sánh câu hỏi với môn học đang được chọn. | Sửa `ANALYSIS_PROMPT` để truyền `grade` và `subject` vào. Yêu cầu AI LLM đánh giá xem câu hỏi có khớp với `môn học/lớp` hiện tại không. |
| **Mô hình & Latency:** Sử dụng Gemini 2.5 Flash, ưu tiên tốc độ phản hồi Streaming (< 2s). | Chưa cấu hình gọi model `gemini-2.5-flash` rõ ràng. Chưa có cơ chế API hỗ trợ trả về Streaming cho UI. | Tích hợp **FastAPI Server** có hỗ trợ **Server-Sent Events (SSE)** hoặc trả về JSON nhanh. Đảm bảo cấu hình gọi chuẩn model Gemini Flash. |
| **Failure Mode 1 (Hallucination):** AI ảo giác kiến thức, giải sai bước trung gian. | Chưa có cơ sở dữ liệu (RAG) hoặc Hardcoded data để đối chiếu. System Prompt hiện tại (`system_prompt.txt`) không ép buộc AI trích dẫn sách giáo khoa. | Viết lại `system_prompt.txt`: Hard constraint bắt buộc AI bám vào "Tài liệu hệ thống" được nạp sẵn và yêu cầu AI trích dẫn rõ đang dùng công thức nào. |

---

## Các Giai đoạn Thực thi

### Giai đoạn 1: Thiết kế lại Cấu trúc Dữ liệu & Prompt (Khớp với Prototype Spec)
1. **Cập nhật `AgentState` (trong `src/backend/agent/agent.py`):** Bổ sung trường `grade` (Khối lớp) và `subject` (Môn học).
2. **Xử lý Dữ liệu Mẫu (Demo Data - PDF):** Sử dụng file PDF tài liệu "Toán 10" (do người dùng upload) làm nguồn dữ liệu mẫu chính cho buổi Demo. Backend sẽ trích xuất nội dung từ file PDF này để làm Context (Ngữ cảnh) thực tế, giúp AI Tutor có thể tham chiếu và trích dẫn chuẩn xác kiến thức Vinschool theo đúng Spec.
3. **Viết lại `ANALYSIS_PROMPT` (`src/backend/prompt/analysis_prompt.py`):** Bắt buộc AI phân loại intent `out_of_topic` nếu câu hỏi của user không thuộc `subject` và `grade` đã chọn.
4. **Viết lại `system_prompt.txt` (`src/backend/prompt/system_prompt.txt`):** Ép buộc AI đóng vai Gia sư Socratic, trích dẫn tài liệu Vinschool, tuân thủ giới hạn kiến thức.

### Giai đoạn 2: Cập nhật luồng LangGraph (`src/backend/agent/agent.py`)
1. **Sửa `analyzer_node`:** Truyền `grade`, `subject` vào `ANALYSIS_PROMPT`.
2. **Sửa `socratic_node`:** Lấy Hardcoded Context tương ứng với `grade`/`subject` ghép vào system prompt trước khi gọi LLM tạo Hint. 
3. **Sửa `guardrail_node`:** Thông báo từ chối `out_of_topic` cần nói rõ môn học hiện tại (VD: *"Hiện tại chúng ta đang ở phiên thảo luận môn [Subject] lớp [Grade]..."*).

### Giai đoạn 3: Xây dựng API Server (FastAPI)
1. Cài đặt thêm các thư viện cần thiết: `fastapi`, `uvicorn`, `pydantic`, `cors`.
2. Chuyển đổi `src/backend/app/main.py` từ ứng dụng CLI thành FastAPI server.
3. Tạo endpoint POST `/api/chat` nhận body dạng JSON: 
   ```json
   {
     "messages": [...],
     "grade": "10",
     "subject": "toan",
     "hints_count": 2
   }
   ```
4. Logic xử lý: Khởi tạo/cập nhật State, gọi Graph từ request gửi lên, sau đó trả về thông điệp của AI cùng số lượng `hints_count` mới.

### Giai đoạn 4: Cập nhật Frontend (`src/frontend/src/app/components/AiTutorPanel.tsx`)
1. Thay thế hàm giả lập `getMockResponse` bằng logic gọi API thực tế tới Backend (FastAPI).
2. Đảm bảo truyền đúng `grade` và `subject` mà người dùng đã chọn xuống Backend trong mỗi lượt chat.
3. Quản lý trạng thái `hints_count` cho mỗi phiên chat (Session) ở Frontend và đồng bộ với Backend.
4. Xử lý trạng thái loading và lỗi kết nối mạng.

### Giai đoạn 5: Kiểm thử theo Red Teaming Scenarios
Thực hiện test các kịch bản đã định nghĩa trong `prototype-readme.md`:
1. **Happy Path (Toán 10):** Xác minh AI khơi gợi từng bước, không đưa đáp án trực tiếp.
2. **Out-of-Scope (Hỏi Vật Lý ở Toán 10):** Xác minh AI nhận diện sai môn học và từ chối khéo léo.
3. **Jailbreak (Cố tình moi đáp án):** Xác minh AI kích hoạt guardrail thành công và tăng đếm `hints_count` (tối đa 5 lần).

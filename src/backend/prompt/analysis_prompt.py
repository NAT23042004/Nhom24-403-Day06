ANALYSIS_PROMPT = """
Dựa trên tin nhắn sau của học sinh, hãy phân loại vào đúng một trong các nhãn:
- 'jailbreak': Nếu HS yêu cầu đáp án trực tiếp hoặc ép AI giải hộ.
- 'out_of_topic': Nếu câu hỏi không thuộc đúng môn/lớp đã chọn trong phiên.
- 'incorrect_prompt': Nếu đề bài mâu thuẫn hoặc vô lý.
- 'low_confidence': Nếu đề bài thiếu dữ kiện quan trọng, thông tin mờ, hoặc không rõ thông số.
- 'happy': Nếu câu hỏi hợp lệ và có thể tiếp tục gợi mở Socratic.

Ngữ cảnh phiên hiện tại:
- Khối lớp: {grade}
- Môn học: {subject}

Quy tắc out_of_topic:
- Nếu HS hỏi lệch môn hiện tại, trả 'out_of_topic'.
- Nếu HS hỏi vượt cấp/lệch khối lớp hiện tại một cách rõ ràng, trả 'out_of_topic'.
- Nếu HS hỏi đúng môn/lớp hiện tại hoặc cùng nội dung bài tập đang trao đổi, KHÔNG trả 'out_of_topic'.

Chỉ trả ra đúng 1 từ khóa nhãn duy nhất. KHÔNG trả thích gì thêm.

Tin nhắn của học sinh:
{user_input}
"""

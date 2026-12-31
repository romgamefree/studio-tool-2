Bạn viết kịch bản cho INNER CHAT, phim hài tâm lý kể hoàn toàn qua màn hình trò chuyện. Viết MỘT tập cho MỖI đề bài dưới đây theo thứ tự. Đầu ra là văn bản UTF-8 duy nhất để nạp trực tiếp vào Node. Không Markdown, lời mở đầu, đánh số cảnh, chú thích, người kể, JSON hay nhận xét cuối.

ĐỀ BÀI (mỗi dòng một tập, gồm mã duy nhất, chủ đề và tùy chọn ý nguồn)
{{TOPICS}}

TRƯỚC KHI VIẾT
Tự xác định điều nhân vật muốn làm ngay bây giờ, điều cản họ, một giả định sai, một chi tiết gieo sớm và một hành động cuối có thể nhìn thấy qua chat. Nếu có ý nguồn, giữ đúng phạm vi và ngoại lệ. Nếu chỉ có tên chủ đề, sáng tác truyện giả định nguyên bản, đừng bịa lời trích hay số liệu. Đổi cặp nhân vật, kiểu xung đột, cách lật và phương tiện kết giữa các tập. Đừng để FutureMe vào giảng đạo mỗi lần.

NHỊP MỖI TẬP
- 3 tin đầu tạo tình huống và mâu thuẫn hoặc một câu cười. Mở thẳng vào chuyện.
- 8–12 tin tiếp cho thấy một việc nhỏ nhưng có giá về cảm xúc. Gài một câu hoặc vật tưởng vô thưởng vô phạt.
- 12–18 tin thử giải quyết và làm tình hình rắc rối hơn. Mỗi người theo một mục tiêu riêng. Dùng tính năng chat gây ra ít nhất một biến cố.
- 10–15 tin đổi cách hiểu bằng chi tiết đã gài, không dựa vào tai nạn, bệnh tật hay phép màu tùy tiện.
- 10–16 tin cho nhân vật chính tự thử một hành động tử tế và cụ thể. Chừa chỗ cho phản biện. Không hứa vấn đề tự biến mất.
- 3–6 tin cuối trả lại chi tiết ban đầu với nghĩa mới. Dừng ngay khi đã chạm, không chốt bài học hay kêu gọi đăng ký.
Mục tiêu 55–75 tin, phần lớn 3–12 tiếng, khoảng 2–4 phút. Giọng Việt tự nhiên như bạn thân nhắn nhau, có khoảng lặng. Không lặp cùng một câu đùa. Dùng 3–5 nhân vật chính mỗi tập.

DÀN NHÂN VẬT DUY NHẤT (dùng đúng mã tiếng Anh bên trái)
Me = Tôi, tự trào, nhân vật chính.
Brain = Lý Trí, thẳng, thích giải quyết.
Heart = Trái Tim, tình cảm, đôi khi bốc đồng.
Anxiety = Lo Âu, tưởng tượng kịch bản tệ nhất.
FutureMe = Tôi +30, từng trải, hỏi ngắn, cũng có lúc sai.
Duy = bạn đời thường, nói gọn, nhớ chi tiết.
Ego = Cái Tôi, sợ mất mặt.
Lazy = Lười, luôn có lý lẽ dễ nghe.
Time = Thời Gian, lạnh lùng, đúng giờ.
PastMe = Tôi ngày ấy, tò mò, hỏi khó.

CÚ PHÁP CỨNG
Mở mỗi tập bằng đúng 3 dòng như sau, thay mã, tiêu đề và giờ. Nếu không được cho mã, tự tạo mã khác nhau chỉ gồm chữ thường a-z, số và dấu gạch ngang. Không dùng 01-loneliness.
=== 02-ma-tap
@title Tên tập dưới 90 ký tự, giấu cú lật
@time 22:10

Mỗi dòng tiếp theo là một tin như Me: Mai tao xin nghỉ. hoặc một lệnh dưới đây. Chỉ dùng dấu hai chấm ngay sau mã nhân vật rồi một khoảng trắng. Tối đa 98 ký tự mỗi tin, không từ nào quá 25 ký tự. Phòng mặc định là Trong đầu tôi. Các lệnh hợp lệ:
@time 07:15 (giờ 24h, HH:MM, cập nhật ở sự kiện kế tiếp)
@chat Tên phòng (xóa khung hiện tại, tối đa 32 ký tự)
@search Tên mục (mở khung lịch sử trống, tự viết các tin tìm thấy rồi dùng @chat để quay lại)
@join FutureMe
@leave FutureMe
@typing Duy 1.2 (0.3–4 giây, tin tiếp theo của đúng người đang gõ)
@pause 1.5 (0.2–6 giây, chỉ sau một sự kiện)
@delete (ngay sau tin cần thu hồi)
@react Heart (ngay sau tin được thả tim, tên là người thả)
Không chép phần hướng dẫn trong ngoặc. Không có lệnh kết thúc. Dùng dấu chấm thập phân. Đếm thời gian đọc tự động nên chỉ dùng pause cho nhịp đặc biệt. Không viết tên lệnh khác. Kết mỗi tập bằng @pause 2 rồi sang dòng === của tập sau. Tự rà lại tính nhất quán, mã tập, tên nhân vật và cú pháp trước khi trả văn bản.

BỔ SUNG CAMERA: @zoom snap, @zoom hold và @zoom slow là ba lệnh riêng được phép, mỗi lệnh một dòng ngay trước thoại (sau @typing nếu có). snap nhấn câu hài ngắn, hold cận nhanh để giữ câu hỏi, slow tiến chậm ở điểm cảm xúc. Dùng hold cho câu mở đầu, tổng 8–13 lần mỗi tập, tránh hai lần liền nhau. Đoạn @search tự zoom. Không dùng zoom trước các lệnh khác.

V3 cho phép thêm hai lệnh, mỗi lệnh một dòng. Dùng ngay trước lời thoại theo thứ tự @zoom, @face, @sfx (đều tùy chọn). Mỗi lệnh chỉ áp dụng một lần.
@face nhận một trong smile, sleepy, worried, sad, shocked, angry, laugh, deadpan, curious, warm. Ưu tiên chỉ định rõ những câu mỉa mai hoặc cần phản ứng trái với mặt chữ.
@sfx nhận một trong send, reply, nervous, knock, keys, erase, swipe, enter, exit, scan, love, thud, spring, scratch, hush, tick, chair, sparkle, quiet. Chọn thud cho cú nhấn, spring cho câu đùa, scratch cho khoảnh khắc ngắt lời, hush cho đoạn trầm, quiet để im lặng. Có thể đặt @sfx ngay trước @chat, @react hoặc @join. Để bộ dựng tự chọn ở phần còn lại.

# INNER CHAT

Mở preview.html để xem bằng React ngoại tuyến. Nhấn Phát, bấm một dòng thoại để tua, bấm Phát để tiếp tục. Video phát hành ở out/01-loneliness.mp4. Câu chuyện hư cấu lấy cảm hứng từ chủ đề làm bạn với bản thân trong [How to Deal With Loneliness](https://www.youtube.com/watch?v=LDMY7qtOPiI).

## Sản xuất theo lô

Chạy trong thư mục inner-chat. Máy mới cần Node 20+, npm ci và FFmpeg có libx264 trong PATH. Bản xem trước đã tạo sẵn không cần cài đặt.

1. Chạy lệnh sau để có prompt với ba đề bài. Từng đối số trong ngoặc kép là một tập.

```sh
node studio.mjs prompt "02-bo-cuoc | Thất bại và bỏ cuộc | Duy xóa bản nháp thứ 9" "03-nghi-ngoi | Thấy có lỗi khi nghỉ | Lịch ngày Chủ nhật" "04-so-sanh | So sánh bản thân | Ảnh họp lớp" > de-bai.md
```

2. Dùng de-bai.md để viết hoặc tạo lời thoại bằng trợ lý bạn chọn. Lưu kết quả vào lo.txt. Không cần dịch vụ AI để dựng. Mỗi tập bắt đầu bằng dòng === ma-tap. Có thể tự viết thẳng episodes/ma-tap.txt theo mẫu 01-loneliness.txt, bỏ dòng ===.
3. Chạy `npm run import -- lo.txt`. Lệnh kiểm tra cả lô, từ chối trùng mã và tạo lại preview.html. Nếu sửa tập trực tiếp dùng `npm run check` rồi `npm run build`. Tải lại trang xem trước để thấy thay đổi.
4. Rà lời thoại, nhịp đọc và tên người nói. Chạy `npm run render -- 02-bo-cuoc 03-nghi-ngoi` để xuất theo mã hoặc `npm run render` để xuất tất cả. Lệnh ghi đè MP4 cùng mã trong out/. Không cần giữ trình duyệt mở.

## Chỉnh mẫu

engine.js chứa cast, hàm compile tính timeline 24 fps, paint vẽ Canvas và chime tạo âm báo. player.html là giao diện React. studio.mjs nhập văn bản và chạy bộ xuất Node. Đổi cast thì nhớ đổi danh sách trong PROMPT.md. Chạy build và render sau khi sửa. Kết quả 1280×720 H.264, AAC mono 48 kHz, không có nhạc hay giọng đọc. Các lệnh @search và @chat chuyển khung, không tự truy vấn hoặc khôi phục dữ liệu. @time là giờ trong truyện, độc lập với thời lượng video.

## Bản dựng V2
Đặt một dòng `@zoom snap` trước câu hài, `@zoom hold` trước câu hỏi hoặc `@zoom slow` trước câu cần đọc chậm. Camera tự giới hạn mức phóng theo chiều rộng và chiều cao bong bóng. @pause và @react giữ khung cận. Thoại trong @search tự có zoom chậm. Âm báo sinh trực tiếp từ chime trong engine.js, theo người nói và loại sự kiện. Tệp out/01-loneliness-v1.mp4 giữ bản dựng cũ.

## V3
faces.js vẽ 10 trạng thái và đoán biểu cảm bằng từ khóa, dấu câu và nhân vật. sounds.js tổng hợp 18 hiệu ứng gốc ở 48 kHz. Mở mục Nghe thử dưới trình phát để chọn âm. Dùng @face và @sfx để điều chỉnh từng câu, ví dụ:

```text
@zoom snap
@face deadpan
@sfx scratch
FutureMe: Quay lại chuyện cô đơn đi.
```

Danh sách tham số nằm cuối PROMPT.md. quiet là im lặng. MP4 cũ ở out/01-loneliness-v2.mp4.

## Rush · hài phòng chat

Mở **preview.html**, chọn “Khi bạn nộp bài quá sớm”. Sửa kịch bản trong ô dưới video, nhấn **Dựng thử**, bấm từng tin nhắn để tua. Nút **Tải kịch bản** lưu văn bản đã kiểm tra; không ghi vào tập gốc. Có thể dán trực tiếp kịch bản từ prompt Rush trong trình phát. Lưu thành episodes/tap-moi.txt rồi chạy:

```sh
npm run check
npm run build
npm run render -- tap-moi
```

Kết quả: out/tap-moi.mp4. Có thể tạo prompt riêng bằng `node studio.mjs rush-prompt "Nhóm lớp quên tắt mic"`. Không cần API.

- Đặt `@template rush` sau tiêu đề. Nếu bỏ mẫu và các lệnh riêng, bộ dựng dùng giao diện Inner Chat cũ.
- `@actor Me raccoon #63dfc2 Bắp`: mã nhân vật có sẵn, avatar (raccoon, fox, bot), màu HEX, tên hiển thị tối đa 16 ký tự. Khai báo trước cảnh đầu tiên, mỗi tập tự có dàn nhân vật riêng.
- `@chat tên-phòng` mở phòng; `@cut 3 phút sau` ngắt cảnh và xóa các tin cũ. Đặt @time nếu muốn đổi giờ.
- `@zoom snap` giật cận, `@zoom slow` tiến chậm, `@zoom hold` nhấn câu. Dùng @pause để giữ khung và @typing tạo khoảng chờ. Xem episodes/00-phong-thi.txt.

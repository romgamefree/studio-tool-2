# Xưởng video đố vui

Trang web chạy trên máy của bạn để làm video đố vui: nhập câu hỏi, gắn ảnh, chọn giọng đọc, xem trước, rồi xuất ra file MP4 kèm thumbnail.

Mỗi video gồm: intro → các câu hỏi (đọc câu hỏi, đếm giờ, hiện đáp án) → màn chấm điểm → outro. Giữa các cảnh có hiệu ứng chuyển cảnh.

## Chạy

Cần có [Node.js](https://nodejs.org) 22 trở lên và ffmpeg (`brew install ffmpeg`).

```bash
npm install     # chỉ cần chạy lần đầu
npm start
```

Mở <http://localhost:5178>. Giữ cửa sổ dòng lệnh mở trong lúc làm việc, bấm `Ctrl + C` để tắt.

Nếu cổng 5178 đang bận: `PORT=5179 npm start`.

## Nhập nhiều câu một lúc

Bấm **Nhập từ CSV hoặc Excel**, rồi chọn file CSV hoặc dán thẳng các ô chép từ Excel / Google Sheets. Dòng đầu là tên cột:

| Cột | Bắt buộc | Ý nghĩa |
|---|---|---|
| `cau_hoi` | có | Nội dung câu hỏi |
| `a`, `b` | có | Hai đáp án đầu |
| `c`, `d` | không | Đáp án thêm, để trống nếu không dùng |
| `dap_an` | có | Đáp án đúng: chữ cái (`B`), số thứ tự (`2`) hoặc chép lại nội dung đáp án |
| `loi_doc_dap_an` | không | Câu đọc khi hiện đáp án, ví dụ "Đó là Tokyo." |
| `loi_doc_cau_hoi` | không | Lời đọc câu hỏi, dùng khi giọng đọc sai tên riêng hoặc số |

Trong hộp thoại nhập có sẵn nút tải file mẫu.

## Gắn ảnh hàng loạt

Đặt tên ảnh theo số câu rồi bấm **Gắn ảnh hàng loạt** và chọn tất cả:

- `12.jpg`: ảnh của câu 12
- `12-dap-an.jpg`: ảnh thay thế khi hiện đáp án câu 12 (không bắt buộc)

Ảnh PNG đã tách nền sẽ hiện không khung. Ảnh khác nằm trong khung trắng và được cắt cho vừa khung.

## Nền, chuyển cảnh và nhạc

Tải lên trong **Cài đặt chung**. Chưa tải gì thì video dùng nền và hiệu ứng tự vẽ có sẵn, dùng tự do được.

- **Video nền:** nên dài 4–60 giây và lặp khớp. Nếu không khớp, chỗ nối được hòa mờ tự động. Màu nền tự đổi theo từng câu nên chỉ cần một file.
- **Chuyển cảnh:** video có phông xanh lá hoặc xanh dương, trong đó hiệu ứng che kín màn hình ít nhất một lần. Câu hỏi được đổi đúng lúc màn hình bị che kín.
- **Nhạc nền:** tự lặp, tự nhỏ xuống khi có giọng đọc và tắt dần ở cuối.

File tải từ trang khác (Vecteezy, YouTube Audio Library...) có điều kiện sử dụng riêng. Hãy đọc trước khi đăng video.

## Giọng đọc

**Giọng macOS** (như Linh) dùng được ngay, nhưng giấy phép của Apple chỉ cho dùng với mục đích cá nhân, không cho dùng khi chia sẻ công khai hoặc kiếm tiền. Hãy coi đây là giọng để làm nháp.

**Giọng Google** dùng cho video đăng YouTube. Cách thêm:

1. Vào [Google Cloud Console](https://console.cloud.google.com), tạo một dự án và bật thanh toán (billing).
2. Bật [Cloud Text-to-Speech API](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com).
3. Vào [Credentials](https://console.cloud.google.com/apis/credentials), chọn **Create credentials → API key**. Ở phần **API restrictions**, chỉ cho phép Cloud Text-to-Speech API.
4. Chép file `.env.example` thành `.env`, dán khóa vào sau `GOOGLE_TTS_API_KEY=`.
5. Tắt rồi chạy lại `npm start`. Giọng Google sẽ hiện trong **Cài đặt chung → Giọng**.

Một video 100 câu dùng khoảng 9.000 ký tự. Tháng 12/2026, Google miễn phí 1 triệu ký tự mỗi tháng cho giọng Chirp 3 HD, sau đó tính 30 USD cho mỗi 1 triệu ký tự ([bảng giá](https://cloud.google.com/text-to-speech/pricing)). Câu đã đọc được lưu lại nên sửa và xuất lại không tốn thêm.

Không gửi file `.env` cho người khác.

## File nằm ở đâu

Tất cả nằm trong thư mục `data/`:

| Thư mục | Nội dung |
|---|---|
| `data/projects/<mã>/output/` | Video và thumbnail đã xuất. Mở nhanh bằng nút **Mở thư mục** |
| `data/projects/<mã>/assets/` | Ảnh, nền, nhạc đã tải lên |
| `data/projects/<mã>/cache/` | Các cảnh đã dựng, để lần xuất sau chỉ dựng lại cảnh có sửa |
| `data/trash/` | Video đã xóa trong web. Muốn lấy lại thì chuyển thư mục về `data/projects/` và bỏ phần `-` cùng dãy số ở cuối tên |

Xóa thư mục `cache` lúc nào cũng được khi cần thêm dung lượng, web sẽ tạo lại. Muốn sao lưu thì chép cả thư mục `data/`.

## Đăng lên YouTube

- Xuất bản 1080p, tải lên file MP4 và file JPG (thumbnail 4K, dưới 2 MB).
- Outro có hai khung video và một chỗ cho nút đăng ký. Vào YouTube Studio → **Màn hình kết thúc**, đặt các phần tử trùng lên những khung này.

## Dành cho người sửa code

```bash
npm run dev     # tự tải lại khi sửa giao diện
npm test        # 25 bài kiểm thử, gồm một lần xuất video thật
```

- `shared/`: mô hình dữ liệu, dòng thời gian và phần vẽ từng cảnh. Trình duyệt và máy chủ dùng chung nên bản xem trước giống video xuất ra.
- `server/`: lưu dự án, giọng đọc, xử lý nền và chuyển cảnh, dựng video.
- `web/`: giao diện React.

Phông chữ Be Vietnam Pro dùng theo giấy phép SIL Open Font License (`assets/fonts/OFL.txt`).

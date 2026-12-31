# Xưởng video

Trang web chạy trên máy của bạn để làm hai loại video, mỗi loại đều xem trước được rồi xuất ra file MP4 kèm thumbnail:

- **Đố vui:** nhập câu hỏi, gắn ảnh, chọn giọng đọc.
- **Vượt tường:** bức tường khoét hình người bay tới theo nhạc, người xem tạo dáng cho lọt. Xem mục [Video vượt tường](#video-vượt-tường).

Ở trang đầu, chọn loại video rồi bấm **Tạo video**. Các mục dưới đây nói về video đố vui, trừ khi ghi khác.

Mỗi video đố vui gồm: intro → các câu hỏi (đọc câu hỏi, đếm giờ, hiện đáp án) → màn chấm điểm → outro. Giữa các cảnh có hiệu ứng chuyển cảnh.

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

Có hai nguồn giọng, đều cấu hình trên web: bấm **Cấu hình giọng đọc** ở trang chủ, hoặc **Cấu hình** trong **Cài đặt chung → Giọng đọc**. Cần ít nhất một nguồn. Mỗi video chọn nguồn và giọng riêng.

| | Model trên Modal | Google Cloud |
|---|---|---|
| Giọng | 25 giọng Việt cả ba miền | Khoảng 40 giọng Việt, thêm các giọng Anh |
| Cần có | Tài khoản [Modal](https://modal.com) | Khóa API của dự án Google Cloud đã bật thanh toán |
| Chi phí | Khoảng 5 cent cho video 100 câu. Gói Starter của Modal có sẵn 30 USD mỗi tháng ([bảng giá](https://modal.com/pricing)) | Giọng Chirp 3 HD miễn phí 1 triệu ký tự mỗi tháng, sau đó 30 USD cho mỗi 1 triệu ([bảng giá](https://cloud.google.com/text-to-speech/pricing), tháng 12/2026). Video 100 câu dùng khoảng 9.000 ký tự |
| Tốc độ | Câu đầu sau lúc nghỉ chờ khoảng 10 giây, các câu sau 1–4 giây | Không phải chờ khởi động |

### Model trên Modal

Model là [VieNeu-TTS v3 Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo), mã nguồn mở. Giấy phép Apache-2.0 cho dùng cả model lẫn các giọng có sẵn trong video kiếm tiền.

1. Cài [uv](https://docs.astral.sh/uv/) bằng lệnh `brew install uv`. Web dùng công cụ này để đưa chương trình đọc lên Modal.
2. Chọn tài khoản. Nếu máy đã đăng nhập Modal bằng dòng lệnh thì tài khoản có sẵn trong danh sách. Nếu chưa, tạo token tại [modal.com/settings/tokens](https://modal.com/settings/tokens) rồi dán vào ô.
3. Bấm **Cài lên Modal**. Mỗi tài khoản chỉ cần cài một lần.

Có thể thêm nhiều tài khoản và đổi qua lại lúc nào cũng được. Câu đã đọc bằng tài khoản này không phải đọc lại bằng tài khoản kia.

**Giới hạn 3 USD:** khi tài khoản đang chọn còn dưới 3 USD tín dụng trong tháng, web báo lỗi và không tạo giọng mới. Đổi sang tài khoản còn đủ thì tạo tiếp được ngay. Câu đã đọc rồi vẫn nghe và xuất video bình thường.

- Số còn lại hiện trong khung **Model trên Modal**. Web tính bằng 30 USD mỗi tháng của gói Starter trừ phần đã dùng. Gói khác thì sửa `CREDIT` trong `server/tts-modal.js`; muốn đổi mức 3 USD thì sửa `LEAST` ở cùng dòng.
- Modal cập nhật số đã dùng chậm vài phút, nên số trên web có thể cao hơn thực tế một chút.
- Token phải có quyền xem thanh toán. Token của chủ tài khoản có sẵn quyền này. Không đọc được số còn lại thì web cũng không tạo giọng mới.

### Google Cloud

Dán khóa vào ô **Khóa API**. Các bước lấy khóa nằm trong mục **Cách lấy khóa** ngay dưới ô đó. Khóa phải tạo trong Google Cloud Console; khóa của Google AI Studio (bắt đầu bằng `AQ.`) chỉ dùng được cho Gemini.

### Khi làm video

- **Đọc sai tên riêng hoặc số:** mở câu hỏi, gõ lại cách đọc vào ô **Đọc câu hỏi** hoặc **Đọc đáp án**. Với giọng Modal, đổi một chữ hay dấu câu cũng cho ra bản đọc khác.
- **Không tốn thêm:** câu đã đọc được lưu lại, nên sửa hình, đổi tốc độ đọc hay xuất lại đều không gọi Modal hay Google nữa.

## Video vượt tường

Mỗi video là một danh sách các bức tường. Mỗi tường dài 9,4 giây: cảnh báo, hiện dáng, đếm 3-2-1, rồi tường bay tới đúng nhịp nhạc. Trước đó có phần mở đầu và hướng dẫn cách chơi (tắt được), sau cùng là lời cảm ơn và nút đăng ký.

- **Bốn phong cách hình ảnh:** đáy biển (mặc định cho video mới), giấy cắt, rèm tia sáng, sân khấu neon. Chọn ở **Cài đặt chung → Phong cách hình ảnh**. Mỗi phong cách có sân khấu, bức tường, chữ và bản nhạc riêng; dáng, nhịp và thứ tự tường giữ nguyên.
- **Ba kiểu chơi:** 1 người, 2 người phối hợp chung một tường, 2 người đối kháng chia đôi màn hình.
- **Mỗi tường:** chọn dáng trong bảng hình, màu tường và sân khấu. Dáng 1 người lật trái sang phải được.
- **Tạo nhanh cả danh sách:** chọn số tường (tối đa 40) và kiểu chơi, web chọn dáng và màu ngẫu nhiên, hai tường liền nhau không trùng. Sau đó vẫn sửa được từng tường.
- **Xem trước:** hình và nhạc giống video xuất ra. Nhạc cho mỗi độ dài được tạo một lần, mất vài giây.
- **Chữ trên video:** mặc định là tiếng Anh. Đổi ở **Cài đặt chung → Chữ trên video**.
- **Thumbnail:** chọn bức tường muốn đưa lên, ảnh xuất ra cỡ 1920 × 1080.

Hình, nhạc và tiếng động đều do code tạo ra, không dùng file của ai khác. Video loại này không có giọng đọc nên không cần cấu hình Modal hay Google.

## File nằm ở đâu

Tất cả nằm trong thư mục `data/`:

| Thư mục | Nội dung |
|---|---|
| `data/projects/<mã>/output/` | Video và thumbnail đã xuất. Mở nhanh bằng nút **Mở thư mục** |
| `data/projects/<mã>/assets/` | Ảnh, nền, nhạc đã tải lên |
| `data/projects/<mã>/cache/` | Các cảnh đã dựng, để lần xuất sau chỉ dựng lại cảnh có sửa |
| `data/cache/wall-sound/` | Nhạc của video vượt tường, mỗi độ dài một file, giữ 8 file dùng gần nhất |
| `data/settings.json` | Khóa Google và token Modal đã nhập trên web. Đừng gửi file này cho người khác |
| `data/trash/` | Video đã xóa trong web. Muốn lấy lại thì chuyển thư mục về `data/projects/` và bỏ phần `-` cùng dãy số ở cuối tên |

Xóa thư mục `cache` lúc nào cũng được khi cần thêm dung lượng, web sẽ tạo lại. Muốn sao lưu thì chép cả thư mục `data/`.

## Đăng lên YouTube

- Xuất bản 1080p, tải lên file MP4 và file JPG (thumbnail 4K, dưới 2 MB).
- Outro có hai khung video và một chỗ cho nút đăng ký. Vào YouTube Studio → **Màn hình kết thúc**, đặt các phần tử trùng lên những khung này.

## Dành cho người sửa code

```bash
npm run dev     # tự tải lại khi sửa giao diện
npm test        # 37 bài kiểm thử, gồm hai lần xuất video thật
```

- `shared/`: mô hình dữ liệu, dòng thời gian và phần vẽ từng cảnh. Trình duyệt và máy chủ dùng chung nên bản xem trước giống video xuất ra.
- `shared/wall/`: toàn bộ video vượt tường: danh sách tường và nhịp (`model.js`), dáng người (`poses.js`), phần vẽ (`engine.js` giữ nhịp chuyển động và phong cách đầu tiên, `kit.js` là công cụ dùng chung, mỗi file trong `looks/` là một phong cách), nhạc (`sound.js`).
- `server/`: lưu dự án, giọng đọc, xử lý nền và chuyển cảnh, dựng video. Video vượt tường dựng ở `wall-render.js` và `wall-worker.js`.
- `modal/`: chương trình đọc chạy trên Modal và danh sách giọng. Sửa xong thì bấm **Cài lại giọng đọc** trên web, hoặc chạy `npm run voice:deploy` rồi khởi động lại web.
- `web/`: giao diện React. Trang soạn video vượt tường là `web/wall/WallEditor.jsx`.

Muốn thêm một phong cách: viết một file trong `shared/wall/looks/` theo mẫu các file có sẵn (chỉ cần vẽ lại những phần muốn khác), thêm vào `LOOKS` trong `engine.js`, tên tiếng Việt vào `LOOK_NAMES` trong `model.js` và một bản nhạc vào `TUNES` trong `sound.js`.

Muốn thêm một dáng: thêm góc các khớp vào `POSES` trong `shared/wall/poses.js` và tên tiếng Việt vào `SOLO` trong `shared/wall/model.js`.

Muốn thêm một nguồn giọng nữa: viết một module theo mẫu `server/tts-google.js`, thêm vào `SOURCES` trong `server/tts.js`, rồi thêm một thẻ trong `web/Voices.jsx`.

Phông chữ Be Vietnam Pro dùng theo giấy phép SIL Open Font License (`assets/fonts/OFL.txt`).

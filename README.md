# Xưởng video

Trang web chạy trên máy của bạn để làm hai loại video, mỗi loại đều xem trước được rồi xuất ra file MP4 kèm thumbnail:

- **Đố vui:** nhập câu hỏi, gắn ảnh, chọn giọng đọc.
- **Vượt tường:** bức tường khoét hình người bay tới theo nhạc, người xem tạo dáng cho lọt. Xem mục [Video vượt tường](#video-vượt-tường).

Ở trang đầu, chọn loại video rồi bấm **Tạo video**. Các mục dưới đây nói về video đố vui, trừ khi ghi khác.

Mỗi video đố vui gồm: intro → các câu hỏi (đọc câu hỏi, đếm giờ, hiện đáp án, kiến thức tùy chọn) → màn chấm điểm → outro. Giữa các cảnh có hiệu ứng chuyển cảnh.

## Chạy

Cần có [Node.js](https://nodejs.org) 22 trở lên và ffmpeg (`brew install ffmpeg`).

```bash
npm install     # chỉ cần chạy lần đầu
npm start
```

Mở <http://localhost:5178>. Giữ cửa sổ dòng lệnh mở trong lúc làm việc, bấm `Ctrl + C` để tắt.

Nếu cổng 5178 đang bận: `PORT=5179 npm start`.

## Chọn mẫu video

Ở trang chủ, chọn **Trắc nghiệm**, **Popular Answers**, **Đừng nói trùng tôi**, **Đoán ô chữ**, **Nhìn video đoán đáp án** hoặc **Đoán qua hình ảnh** trước khi bấm **Tạo video**. Dự án cũ vẫn dùng mẫu trắc nghiệm.

Trong mọi mẫu, mở **Nhập từ CSV hoặc Excel → Tạo prompt ChatGPT**. Điền chủ đề, số câu, đối tượng và ngôn ngữ, bấm **Copy prompt** rồi dán vào ChatGPT. Dán cả khối mã CSV gồm dòng tên cột. Sau khi bấm **Copy prompt**, giữ hộp thoại mở để Studio kiểm tra theo cấu hình vừa chép (số câu, tên và thứ tự cột, số hình, chữ gợi ý…). Chọn **Nhập CSV thông thường** nếu muốn dùng bảng tính có cấu trúc khác. Kiểm tra lỗi trước khi thay câu mẫu hoặc thêm vào cuối. Ngôn ngữ prompt chỉ áp dụng cho nội dung: chọn giọng tương ứng và chỉnh tiêu đề, intro, chấm điểm, outro trong dự án.

### Kiến thức sau đáp án

Trong từng câu ở cả 5 mẫu, chọn **Kiến thức sau đáp án** → **Video** hoặc **Trình chiếu** rồi nhập thông tin đáng nhớ (tối đa 160 ký tự). Mặc định **Tắt**. Bấm **Kiến thức** dưới khung xem trước để nhảy tới phần này.

- **Video**: tải clip tối đa 500 MB. Studio lấy tối đa 7 giây đầu, giữ tỷ lệ, bỏ âm gốc và lặp nếu clip ngắn.
- **Trình chiếu**: chọn 3–5 ảnh cùng lúc theo thứ tự tên tệp hoặc thay từng ảnh. Ảnh chuyển mờ dần, thông tin luôn nằm bên dưới.
- Thời lượng 4–7 giây cho cả phần, mặc định 6 giây. Nếu bật đọc thông tin, Studio tự kéo dài khi cần để giọng đọc không bị cắt. Phần này bắt đầu sau khi công bố xong đáp án.
- Trong **Tạo prompt ChatGPT**, chọn **Thêm kiến thức sau đáp án** và chọn 3–5 ảnh. Cả 5 mẫu sẽ thêm `kien_thuc`, `tim_video` và `tim_anh_1` đến `tim_anh_3`, `tim_anh_4` hoặc `tim_anh_5` theo số ảnh. Studio vẫn nhận CSV cũ chỉ có `kien_thuc`. Các từ khóa tìm tư liệu bằng tiếng Anh có thể sửa trước khi bấm **Tìm video** hoặc **Tìm ảnh** để mở Google trong tab mới. Đây là gợi ý tìm kiếm, không tự tải tư liệu và không đưa từ khóa vào video. Kiểm tra lại thông tin trước khi đăng. Câu có nội dung ở cột này tự bật trình chiếu; cần gắn ảnh, chuyển sang video hoặc chọn Tắt trước khi xuất.

### Đừng nói trùng tôi

Người xem tự cộng một điểm mỗi lần chọn khác người dẫn. Viết câu hỏi mở hoặc ghi các lựa chọn ngay trong câu hỏi. Khi hết giờ, video mới hiện ảnh và tên lựa chọn của người dẫn. Không có ảnh thì hiện chữ lớn. Trong **Cài đặt chung** có thể đổi tiêu đề, nhãn khi không có ảnh, cách vừa khung và thanh đếm giờ.

CSV dùng hai cột bắt buộc đầu tiên và hai cột lời đọc tùy chọn. Gắn ảnh bật mí hàng loạt theo số câu (1.jpg, 2.png…).

```csv
cau_hoi;dap_an;loi_doc_cau_hoi;loi_doc_dap_an
Đi biển hay leo núi?;Leo núi;;Mình chọn leo núi!
```

### Thumbnail nhiều ảnh

Mở **Thumbnail** và chọn **Ba hình**, **Lưới ảnh**, **Hai lựa chọn** hoặc **Ghép hai hình**. Hai phần tiêu đề nằm trên cùng một hàng, chữ trắng và vàng. Chọn câu bắt đầu để tự lấy ảnh liên tiếp (lặp lại khi thiếu). Bấm một ô để thay ảnh riêng hoặc **Gắn nhiều ảnh** theo thứ tự tên tệp từ ô 1. Các bố cục dùng chung danh sách ảnh riêng, không đổi ảnh câu hỏi.

Trong **Lưới ảnh**, chọn 1–10 cột và 1–8 hàng, giữ trọn ảnh hoặc cắt phủ kín từng ô. Chọn biểu tượng ở góc mỗi ô: không dùng, loa, dấu hỏi, số thứ tự, chữ tùy chọn hoặc ảnh tải lên. Bật **Tìm hình khác biệt** để dùng 2 ảnh và chọn vị trí khác biệt; khi thiếu ảnh sẽ dùng mặt cười. Mẫu hai lựa chọn có thể sửa nhãn trái, phải và chữ giữa. Kiểm tra bản xem trước rồi bấm **Xuất ảnh 4K** để tải JPG.

### Đoán ô chữ

Mỗi câu dùng 1–4 hình và luôn hiện các ô chữ. Trong **Nhập từ CSV hoặc Excel → Tạo prompt ChatGPT → Chữ cái mở sẵn**, chọn giảm dần theo độ khó (3, 2, 1, 0), cố định 1–4 chữ hoặc ẩn hết. Dán CSV do ChatGPT trả về, sau đó gắn ảnh như mẫu Đoán qua hình ảnh. Bấm từng chữ trong câu để thay đổi gợi ý. Các ô còn lại mở khi hết giờ.

Cột **vi_tri_goi_y** đếm từ 1, bỏ khoảng trắng. Với “Cá ngựa”, ghi “1 3” để mở C và N, hoặc “0” để ẩn hết. Luôn để ít nhất một ô trống.

```csv
dap_an;do_kho;vi_tri_goi_y;hinh_1;hinh_2;hinh_3;hinh_4;loi_doc_cau_hoi;loi_doc_dap_an
Cá ngựa;2;1 3;Con cá;Con ngựa;;;;
Dưa hấu;4;0;Quả dưa hấu;;;;;
```

### Nhìn video đoán đáp án

Chọn clip riêng cho từng câu hoặc **Gắn video và ảnh hàng loạt**: 1.mp4, 2.mov… và 1-dap-an.jpg để đổi sang ảnh khi công bố. Nếu không có ảnh, clip tiếp tục chạy dưới đáp án. Studio lấy tối đa 30 giây đầu, giữ tỷ lệ, tắt âm gốc, tự lặp clip ngắn. Chỉnh thời gian suy nghĩ và giữ đáp án trong **Cài đặt chung**. Ảnh đầu clip được dùng cho thumbnail.

```csv
dap_an;do_kho;video_goi_y;loi_doc_cau_hoi;loi_doc_dap_an
Voi;1;elephant walking across savanna;Bạn nhận ra con vật nào?;Đó là con voi!
```

**video_goi_y** là từ khóa tìm video trước đáp án. **tim_video** là từ khóa tìm video kiến thức sau đáp án, không dùng chung hai clip.

### Đoán qua hình ảnh

Trong prompt của **Đoán qua hình ảnh** và **Đoán ô chữ**, chọn **Trộn 1–4 hình** để lặp chu kỳ 2 → 3 → 4 → 1, không tính ảnh kiến thức. Khi dán vào hộp thoại vừa chép prompt, Studio kiểm tra số ảnh từng câu. Nhập CSV thông thường vẫn cho phép tự chọn số hình từng dòng.


Mỗi câu chọn **1–4 hình**. Với câu ghép hình, đặt tiêu đề như “Đuổi hình bắt chữ”. Các hình mặc định nằm sát nhau, không có dấu cộng. Trong **Cài đặt chung**, có thể chọn → hoặc & và hiệu ứng xuất hiện. Dự án mới không hiện ô chữ. Dự án cũ giữ thiết lập ô chữ đã lưu. Khi giảm số hình, ảnh ở vị trí ẩn vẫn được lưu để có thể bật lại.

Dán ví dụ ghép hình sau vào **Nhập từ CSV hoặc Excel**:

~~~csv
dap_an;do_kho;hinh_1;hinh_2;hinh_3;hinh_4;loi_doc_cau_hoi;loi_doc_dap_an
Cá ngựa;1;Con cá;Con ngựa;;;;Đó là cá ngựa!
Xe đạp điện;2;Chiếc xe;Bàn chân đạp;Tia điện;;;
Đầu voi đuôi chuột;3;Cái đầu;Con voi;Cái đuôi;Con chuột;;
~~~

Các cột hinh_1 đến hinh_4 là từ khóa tìm ảnh cho người dựng, không tự tải ảnh. Điền liên tiếp từ trái sang phải. **Gắn ảnh hàng loạt** nhận 1-1.png và 1-2.png cho câu 1, 2-1.jpg đến 2-3.jpg cho câu 2… Số hình tự tăng theo vị trí. Ảnh 1-dap-an.jpg thay cả nhóm khi công bố. Cách nhập một ảnh cũ vẫn dùng được.

Bốn lá cờ chỉ là ví dụ. Trong **Cài đặt chung → Tiêu đề chung**, nhập “Đoán tên trái cây”, “Đây là con gì?” hoặc tên chủ đề khác. Bạn có thể ẩn thang độ khó hoặc dùng nhãn tiếng Anh.

Dùng **Nhập từ CSV hoặc Excel → Tạo prompt ChatGPT** hoặc dán:

~~~csv
dap_an;do_kho;loi_doc_cau_hoi;loi_doc_dap_an
Dưa hấu;1;;Đây là quả dưa hấu!
Măng cụt;2;Bạn nhận ra quả này không?;
~~~

Chỉ bắt buộc cột dap_an. Độ khó 1–4: dễ, trung bình, khó, cực khó. Nếu bỏ lời đọc, video chỉ đếm giờ rồi đọc tên đáp án. Sau khi nhập, chọn **Gắn ảnh hàng loạt** với 1.jpg, 2.jpg… theo số câu hoặc thả ảnh vào từng câu. Ảnh 1-dap-an.jpg thay thế ảnh đầu khi hết giờ nếu có. Giữ nguyên tỉ lệ ảnh, kể cả ảnh dọc. Cần đủ ảnh gợi ý và đáp án để xuất.

### Popular Answers

Mỗi câu có 3–8 đáp án khác nhau, mỗi đáp án có điểm nguyên dương, tổng 100. Ví dụ:

~~~csv
cau_hoi;dap_an_1;diem_1;dap_an_2;diem_2;dap_an_3;diem_3;loi_doc_cau_hoi
Bạn thường mang gì khi ra khỏi nhà?;Điện thoại;50;Ví;30;Chìa khóa;20;
~~~

Thêm cặp cột đến dap_an_8;diem_8 nếu cần. Có thể bỏ cột lời đọc hoặc để trống. Video xếp điểm giảm dần, chờ hết thời gian suy nghĩ rồi lật từng ô. Người xem tự cộng điểm đoán trúng. Trong **Cài đặt chung**, chỉnh số ô tối thiểu, thứ tự mở, âm thanh, đọc điểm và nhịp lật. Khoảng cách sẽ tự tăng nếu lời đọc dài. Giữ nhãn **Điểm mô phỏng** khi dùng số do AI tạo.

## Nhập nhiều câu một lúc (trắc nghiệm)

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

## Thanh đếm ngược

Trong **Cài đặt chung → Thanh đếm ngược**, chọn Liền màu, Sọc chuyển động, Pin phân đoạn hoặc Ánh sáng neon. Đặt màu chính, màu cảnh báo (22% thời gian cuối) và bật/tắt số giây. Các lựa chọn áp dụng cho mọi câu trong video.

Ở **Hình chạy theo thanh**, chọn tia chớp, ngôi sao hoặc **Ảnh của bạn**, rồi thả PNG, JPG hoặc WebP. Nên dùng PNG trong suốt. Kéo thanh kích thước để chỉnh hình. Chọn **Không dùng** để ẩn hình. Bấm **Lúc hỏi** và kéo thanh thời gian để kiểm tra trước khi xuất.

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

Có ba nguồn giọng, đều cấu hình trên web: bấm **Cấu hình giọng đọc** ở trang chủ, hoặc **Cấu hình** trong **Cài đặt chung → Giọng đọc**. Cần ít nhất một nguồn. Mỗi video chọn nguồn và giọng riêng.

### VieNeu Local (CPU, không cần tài khoản)

Trên Mac, cài uv nếu chưa có (brew install uv). Chạy một lần trong thư mục dự án với Internet:

~~~bash
uv venv .venv --python 3.12
uv pip install "vieneu==3.9.2" soundfile
.venv/bin/python -c 'from vieneu import Vieneu; Vieneu(backend="onnx", threads=4).infer("Xin chào.", voice="Quỳnh Anh")'
~~~

Nếu đã chạy thử thành công thì bỏ qua bước này. Khởi động lại bằng **npm start**. Máy chủ tự nạp model từ cache ở chế độ offline, giữ trong RAM và đọc lần lượt từng câu. Dự án chưa chọn giọng ưu tiên Local khi có sẵn. Với video đã chọn Modal hoặc Google, vào **Cài đặt chung → Giọng đọc → VieNeu Local**, chọn giọng và bấm **Nghe thử**.

Trong **Cấu hình giọng đọc → VieNeu Local**, chỉnh số luồng (mặc định tối đa 4) rồi **Áp dụng** để nạp lại model. Thống kê chỉ đo lần tổng hợp mới nhất, không gồm đọc từ cache hay xử lý tốc độ. Local dùng cache riêng, đổi tốc độ không cần tổng hợp lại. Không cần cài Modal cho chế độ này.

### Nguồn giọng đám mây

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
npm test        # 82 bài kiểm thử, gồm vài lần xuất video thật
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

### Nhìn emoji đoán đáp án

Chọn 1–4 emoji mỗi câu hoặc trộn 2 → 3 → 4 → 1 trong prompt. Dán mỗi biểu tượng vào một ô (trên Mac: Control + Command + Space). Ví dụ: 🐟 🐴 → Cá ngựa. Có thể thay từng emoji bằng icon tải lên, kể cả theo tên 1-1.png, 1-2.png… Xóa ảnh để dùng lại emoji. Các cột emoji_1 đến emoji_4 nhận emoji Unicode, không nhận tên ảnh hay URL.

Ghi công khi dùng bộ emoji tích hợp: [Twemoji](https://github.com/jdecked/twemoji), đồ họa của Twitter và các cộng tác viên, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Có thể đặt dòng ghi công trong mô tả video.

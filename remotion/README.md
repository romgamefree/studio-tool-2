# Think Twice

Mở preview.html bằng Chrome để xem bản dựng đã đóng gói. Không cần mạng. Bộ dựng dùng Node.js 20+ và React 18. Khi chuyển máy, chạy npm ci trong thư mục này.

## Mỗi tập mới

1. Chạy `node app.mjs prompt "Chủ đề: cái giá của việc luôn đúng. Tập trước dùng đổi vai. Lần này dùng chi phí ẩn." > tap-02.md`. Có thể thêm ý nguồn vào đề bài. Dùng prompt để soạn thủ công hoặc đưa cho trợ lý viết. Dự án không gọi API.
2. Lưu riêng JSON trả về thành episodes/02.json. Mỗi tệp là một tập. Đặt tên 01, 02, 03 để sắp xếp. Xem episodes/01.json làm mẫu.
3. Chạy `npm run check` để xem lỗi, số cảnh và thời lượng. Kiểm tra nội dung nguồn và tính hợp lý của cú lật bằng tay.
4. Chạy `npm run build` rồi mở lại preview.html. Hoặc chạy `npm start` và truy cập http://127.0.0.1:4173. Khởi động lại sau khi sửa tập.
5. Chọn Xuất tập hoặc Xuất tất cả. Giữ tab phía trước và máy thức. Lưu từng liên kết WebM trước khi đóng trang. Chia thành lô nhỏ vì trình duyệt giữ video trong bộ nhớ. Đây là video tuyến tính, người xem tự ghi nhớ lựa chọn.

Cảnh kể có thời gian đọc bằng số tiếng chia 3,3 làm tròn lên cộng 1 giây, tối thiểu 3 giây. Sau khi đọc câu hỏi, đồng hồ chạy thêm 5 giây, riêng decision 7 giây. Câu cuối giữ thêm 5 giây. Chỉnh nhịp trong app.mjs, hình thức trong hàm draw ở index.html. Không sửa preview.html vì tệp này được tạo lại khi build.

# Hướng dẫn CMS Bản Teen

CMS quản lý bài mới của banteen.io.vn. 76 bài có sẵn trong mã web không nằm ở đây.

## 1. Đưa CMS mới lên (làm đúng thứ tự)

**Bước 1. Người giữ Supabase chạy file SQL (khoảng 2 phút)** (đã chạy ngày 28/12/2026)

1. Vào supabase.com, mở dự án của Bản Teen, chọn **SQL Editor** › **New query**.
2. Mở file `supabase/nang-cap.sql`, chép toàn bộ, dán vào, bấm **Run**. Supabase có thể hỏi lại vì file có lệnh thay quyền truy cập, bấm đồng ý. Làm tiếp y như vậy với `supabase/binh-luan.sql`.
3. Thấy “Success” là xong. Nếu báo lỗi thì không có gì bị thay đổi: chụp lại dòng lỗi gửi cho người làm CMS.

Hai file chỉ thêm bảng, cột và thay quyền truy cập, không xóa bảng hay bài nào. Chạy lại nhiều lần vẫn an toàn. **Từ lúc này CMS cũ không lưu bài được nữa**, nên làm bước 2 ngay sau đó.

**Bước 2. Đưa mã lên GitHub** (đã làm ngày 28/12/2026)

Gộp nhánh `cms-moi` vào `main` ở repo CMS trước, repo web sau. Nếu Cloudflare không tự cập nhật thì vào Cloudflare, mở từng dự án và bấm triển khai lại.

**Bước 3. Kiểm tra**

Đăng nhập CMS, vào **Thành viên / Quyền**, đặt tên hiển thị cho mình. Tạo một bài thử, đi hết các bước tới Đăng, mở web xem rồi gỡ bài.

**Nên làm thêm trong Supabase**

- **Authentication › Sign In / Providers**: tắt cho phép người lạ tự đăng ký. Người lạ có đăng ký cũng không vào được CMS vì chưa có vai trò, nhưng tắt đi cho gọn.
- Đổi mật khẩu quản trị nếu đang dùng mật khẩu dễ đoán: CMS › **Lưu trữ / Cài đặt** › Đổi mật khẩu.

## 2. Thêm người vào tòa soạn

1. Supabase › **Authentication › Users › Invite user**, nhập email.
2. Người đó mở thư, đặt mật khẩu.
3. Trong CMS, mục **Thành viên / Quyền**, chọn vai trò cho họ.

| Vai trò | Làm được |
|---|---|
| Quản trị viên | Mọi việc |
| Biên tập viên | Viết, sửa bài, kiểm tra nguồn & SEO, gửi duyệt, hashtag, kho ảnh. Không tự đăng bài |
| Truyền thông | Soạn bản Facebook/Zalo/TikTok, xếp lịch đăng, xem lượt xem |

Quản trị viên bật tắt được từng quyền ngay trong mục đó.

## 3. Viết và đăng một bài

Kho nội dung › Tạo bản nháp › viết › **Bắt đầu biên tập** › **Gửi kiểm tra nguồn & SEO** › **Đạt, gửi duyệt** › Quản trị viên **Duyệt & đăng** hoặc **hẹn giờ**.

- Sửa bài đã đăng: mở bài, bấm **Tạo bản sửa**. Web giữ nguyên cho tới khi bản sửa được duyệt.
- Phần đang gõ được giữ tạm trên máy. Lỡ đóng tab hay hết phiên đăng nhập, mở lại bài đó trên cùng máy là còn. Bấm **Lưu** (hoặc Ctrl+S) thì người khác mới thấy.
- Bài mới trên web hiện chậm nhất sau khoảng một phút với người đang mở web.

Cách trình bày nội dung, mỗi đoạn cách nhau một dòng trống:

```
## Tiêu đề phụ
### Tiêu đề nhỏ
- gạch đầu dòng
> câu trích dẫn
> — người nói
![chú thích](link ảnh)
@[chú thích](link YouTube)
```

## 4. Duyệt bình luận

Độc giả gửi bình luận ở cuối bài, chỉ cần biệt danh. Bình luận nằm chờ, web chưa hiện gì cho tới khi có người duyệt trong mục **Bình luận** của CMS:

- **Duyệt**: hiện dưới bài. **Ẩn**: cất đi, duyệt lại được. Nút thùng rác: xóa hẳn.
- Đừng duyệt bình luận có họ tên thật, số điện thoại, địa chỉ, lời công kích hay link lạ.
- Lúc đầu chỉ Quản trị viên duyệt được. Muốn giao cho vai trò khác: **Thành viên / Quyền**, bật “Duyệt bình luận”.
- Khi có 20 bình luận trong một phút hoặc 500 bình luận đang chờ, web tạm không nhận thêm để tránh bị gửi rác.

## 5. Khi có sự cố

- **“Cơ sở dữ liệu chưa được nâng cấp”**: chưa chạy bước 1.
- **Muốn quay về CMS cũ**: chạy `supabase/quay-lai.sql`, rồi trên Cloudflare chọn lại bản triển khai trước. Bài đã đăng vẫn còn.
- **Sao lưu**: Lưu trữ / Cài đặt › Tải bản sao lưu. Nên tải trước mỗi lần sửa lớn. File này không có ảnh.
- **Link chia sẻ lên Facebook/Zalo** hiện ảnh và mô tả chung của web, chưa theo từng bài.

## 6. Dành cho người sửa mã

```
npm install
npm run thu-may     # CMS với dữ liệu mẫu ở http://127.0.0.1:5199, không đụng Supabase thật
npm test            # kiểm tra SQL, phân quyền và giao diện (cần có Chrome)
npm run build
```

- Quyền được kiểm tra trong cơ sở dữ liệu (`supabase/nang-cap.sql`, `supabase/binh-luan.sql`), giao diện chỉ ẩn hiện nút cho phù hợp.
- Thêm tiểu mục: sửa `MUC` trong `src/hang.js` và `danhSach` trong `src/cms.js` của repo web.
- `src/noi-dung.js` có ở cả hai repo và phải giống nhau, để xem trước trong CMS khớp với web.
- Thêm bài mới thẳng vào mã web thì thêm đường dẫn bài vào bảng `view_keys` để đếm được lượt xem.
- Thử web với CMS giả lập: xem đầu file `kiem-tra/web.mjs`.

/* Tên gọi dùng chung trong CMS. Chuyên mục phải khớp với src/cms.js của repo web. */
export const WEB = "https://banteen.io.vn";
export const linkBai = (slug) => `${WEB}/pages/bai-viet?bai=${slug}`;

export const MUC = {
  radar: { ten: "Radar 24/7", trang: "pages/radar", tags: ["Giáo dục", "Giới trẻ", "Mạng xã hội", "Văn hóa", "Giao thông", "Thể thao"] },
  "kham-pha": { ten: "Trạm khám phá", trang: "pages/kham-pha", tags: ["Khoa học", "Lịch sử", "Địa lý", "Văn hóa"] },
  "la-ban": { ten: "La bàn tuổi teen", trang: "pages/la-ban", tags: ["Bản thân", "Gia đình & Xã hội", "Mạng & Nghề nghiệp"] },
  song: { ten: "Sóng giải trí", trang: "pages/song-giai-tri", tags: ["Mẹo vặt", "Khéo tay hay làm"] },
};
export const tenMuc = (f) => [MUC[f.section]?.ten, f.tag].filter(Boolean).join(" › ") || "Chưa chọn chuyên mục";

export const VAI = { admin: "Quản trị viên", btv: "Biên tập viên", tt: "Truyền thông" };
export const QUYEN = [
  ["admin:access", "Vào khu quản trị"], ["draft:write", "Tạo, sửa bản nháp"], ["source:review", "Kiểm tra nguồn & SEO"],
  ["content:approve", "Duyệt nội dung"], ["content:publish", "Đăng, hẹn giờ, gỡ, ghim bài"], ["content:edit_any", "Sửa bài giao cho người khác"],
  ["content:archive", "Lưu trữ, khôi phục bài"], ["categories:manage", "Xem thống kê chuyên mục"], ["taxonomy:manage", "Thêm, xóa hashtag"],
  ["media:manage", "Quản lý kho ảnh"], ["analytics:view", "Xem lượt xem"], ["distribution:schedule", "Phát hành đa kênh"], ["comments:moderate", "Duyệt bình luận"], ["roles:manage", "Quản lý thành viên, quyền, sao lưu"],
];
export const KHOA = { admin: ["admin:access", "roles:manage"] };

export const PUB = { published: "Đang công khai", scheduled: "Đã hẹn giờ", never: "Chưa từng đăng", unpublished: "Đã gỡ", archived: "Lưu trữ" };
export const BUOC = [["draft", "Bản nháp"], ["editing", "Đang biên tập"], ["review", "Kiểm tra nguồn & SEO"], ["approval", "Chờ duyệt"]];
export const TEN_BUOC = Object.fromEntries(BUOC);
export const NGUON_ST = { new: "Chưa kiểm tra", ok: "Đã xác nhận", recheck: "Cần kiểm tra lại", broken: "Liên kết lỗi" };

export const KENH = { fb: "Facebook", zalo: "Zalo OA", tiktok: "TikTok" };
export const KENH_NGAN = { web: "Web", fb: "FB", zalo: "Zalo", tiktok: "TikTok" };
export const KENH_ST = { draft: "Bản nháp", pending: "Chờ duyệt", approved: "Đã duyệt" };
export const LICH_ST = { planned: "Chưa đăng", done: "Đã đăng", failed: "Đăng lỗi" };

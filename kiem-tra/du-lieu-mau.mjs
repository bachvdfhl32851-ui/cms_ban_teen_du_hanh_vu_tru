// Bài mẫu để xem giao diện khi có dữ liệu. Chỉ dùng cho máy chủ giả lập.
import { voiVai, NGUOI } from "./csdl.mjs";
const { admin, btv, tt } = NGUOI;
const BIA = (m) => `https://banteen.io.vn/img/qc/radar-${m}.jpg`;
const than = "Đoạn mở đầu của bài mẫu, dùng để xem cách trình bày.\n\n## Vì sao chuyện này đáng để ý\n\n" + "Câu này lặp lại để bài đủ dài khi xem thử giao diện soạn bài. ".repeat(24) + "\n\n- Ý thứ nhất\n- Ý thứ hai\n\n> Một câu trích dẫn mẫu.\n> — Người nói mẫu\n\n### Đọc thêm\n\nĐoạn kết của bài mẫu.";
export async function gieo(db) {
  const goi = (ai, ham, ...p) => voiVai(db, ai.id, async (tx) => (await tx.query(`select public.${ham}(${p.map((_, i) => "$" + (i + 1)).join(",")}) kq`, p)).rows[0].kq);
  const ngay = (n) => new Date(Date.now() + n * 864e5).toISOString();
  const tao = async (title, slug, section, tag, toi, them = {}) => {
    const id = await goi(btv, "article_create", title, slug, section);
    await goi(btv, "article_save", id, 2, slug, { title, section, tag, sapo: "Tóm tắt mẫu cho bài " + title.toLowerCase() + ".", body: than, cover: BIA(7 + (id % 4)), cover_alt: "Ảnh mẫu", author: "Minh Anh", reviewer: admin.id, tags: ["Học đường", "Kỹ năng", "Mẹo vặt"], meta: "Mô tả mẫu dài hơn năm mươi ký tự để qua được bước kiểm tra SEO của trang.", refs: [{ name: "Nguồn mẫu", url: "https://banteen.io.vn", date: "2026-12-20", status: "ok" }], ...them });
    const buoc = ["editing", "review", "approval"];
    for (const b of buoc.slice(0, toi === "live" || toi === "hen" ? 3 : buoc.indexOf(toi) + 1)) await goi(btv, "article_move", id, b);
    if (toi === "live") await goi(admin, "article_approve", id, null);
    if (toi === "hen") await goi(admin, "article_approve", id, ngay(1));
    return id;
  };
  const a = await tao("Bài mẫu: năm cách ôn thi không thức khuya", "bai-mau-on-thi", "la-ban", "Bản thân", "live");
  await tao("Bài mẫu: đèn ông sao từ vỏ hộp sữa", "bai-mau-den-ong-sao", "song", "Khéo tay hay làm", "live", { cover_alt: "", meta: "", refs: [] });
  await tao("Bài mẫu: trường em mở phòng đọc mới", "bai-mau-phong-doc", "radar", "Giáo dục", "hen");
  await tao("Bài mẫu: vì sao trời xanh", "bai-mau-troi-xanh", "kham-pha", "Khoa học", "approval");
  await tao("Bài mẫu: chuyện tên các con phố", "bai-mau-ten-pho", "kham-pha", "Lịch sử", "review", { refs: [{ name: "Nguồn mẫu", url: "https://banteen.io.vn", date: "", status: "recheck" }] });
  await tao("Bài mẫu: nói lời xin lỗi với bạn thân", "bai-mau-xin-loi", "la-ban", "Gia đình & Xã hội", "editing", { tags: ["Tình bạn"] });
  await tao("Bài mẫu: mẹo gấp áo gọn vali", "bai-mau-gap-ao", "song", "Mẹo vặt", "draft", { body: "", sapo: "" });
  await voiVai(db, tt.id, (tx) => tx.query("insert into channel_schedule (article_id, channel, at, note) values ($1,'fb',$2,'Đăng kèm ảnh bìa'),($1,'zalo',$3,''),($1,'tiktok',$4,'')", [a, ngay(-0.1), ngay(0.5), ngay(3)]));
  for (const [bai, ten, chu] of [["bai-mau-on-thi", "Mèo Ngủ Ngày", "Bình luận mẫu: tớ thử cách số 2 rồi, dễ theo hơn tớ nghĩ."], ["ket-ban-o-truong-moi", "Sao Băng", "Bình luận mẫu: mong có thêm bài về lớp học bán trú."], ["bai-mau-on-thi", "Gió", "Bình luận mẫu có số điện thoại, không nên duyệt."]])
    await voiVai(db, null, (tx) => tx.query("select comment_add($1, $2, $3)", [bai, ten, chu]));
  await goi(admin, "comment_set", (await db.query("select id from binh_luan where ten = 'Sao Băng'")).rows[0].id, "hien");
  // lượt xem giả, ghi rõ là số giả để xem biểu đồ
  await db.query("insert into page_views select current_date - d, k, s, (3 + (d * 7 + length(k)) % 11)::int from generate_series(0, 27) d, unnest(array['trang:trang-chu','bai-mau-on-thi','ket-ban-o-truong-moi']) k, unnest(array['search','direct','internal']) s");
}

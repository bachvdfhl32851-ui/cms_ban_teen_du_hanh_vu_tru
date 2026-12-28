import test, { before } from "node:test";
import assert from "node:assert/strict";
import { taoCsdl, nangCap, quayLai, voiVai, NGUOI } from "./csdl.mjs";

let db;
const { admin, btv, tt, moi } = NGUOI;
const hoi = (ai, q, p = []) => voiVai(db, ai?.id, async (tx) => (await tx.query(q, p)).rows);
const goi = async (ai, ham, ...p) => (await hoi(ai, `select public.${ham}(${p.map((_, i) => "$" + (i + 1)).join(",")}) kq`, p))[0].kq;
const chan = (viec, mau) => assert.rejects(viec, (e) => { assert.match(e.message, mau); return true; });
const bai = async (id) => (await db.query("select a.*, p.published, p.publish_at, p.title ptitle, p.slug pslug, p.updated_at pupd, p.refs prefs from articles a left join posts p on p.id = a.post_id where a.id = $1", [id])).rows[0];
const DU = { title: "Bài thử", sapo: "Tóm tắt", body: "Nội dung", section: "song", tag: "Mẹo vặt", cover: "https://a.b/c.webp", tags: ["Phim"], refs: [{ name: "Báo A", url: "https://a.b", status: "recheck", date: "2026-12-01" }], reviewer: btv.id, note: "nội bộ" };
const KHONG_QUYEN = /quyền|permission denied|row-level security|không được/;
let so = 0;
async function taoBai(ai = btv, toi = "draft") {
  const id = await goi(ai, "article_create", "Bài thử " + ++so, "bai-thu-" + so, "song");
  const b = await bai(id);
  await goi(ai, "article_save", id, b.rev, b.slug, { ...DU, title: "Bài thử " + so });
  if (toi !== "draft") await goi(ai, "article_move", id, "review");
  if (toi === "approval" || toi === "live") await goi(btv, "article_move", id, "approval");
  if (toi === "live") await goi(admin, "article_approve", id, null);
  return id;
}
const mai = () => new Date(Date.now() + 864e5).toISOString();
const khachThay = async (slug) => (await hoi(null, "select 1 from posts where published = true and slug = $1", [slug])).length === 1;

before(async () => {
  db = await taoCsdl();
  await db.query("insert into posts (slug, section, tag, title, sapo, cover, body, published) values ('cu-dang','radar','Giáo dục','Bài cũ','s','https://a.b/1.jpg','b',true), ('cu-nhap','radar','Giáo dục','Nháp cũ','s','https://a.b/1.jpg','b',false)");
  await nangCap(db);
  await nangCap(db); // chạy lại lần hai không được lỗi
  await db.query("insert into auth.users values ($1,$2),($3,$4)", [tt.id, tt.email, moi.id, moi.email]);
  await goi(admin, "member_set", btv.id, "btv", "Biên tập");
  await goi(admin, "member_set", tt.id, "tt", "Truyền thông");
});

test("bài và tài khoản cũ được giữ nguyên", async () => {
  const r = (await db.query("select a.pub, a.stage, p.published from articles a join posts p on p.id = a.post_id where p.slug like 'cu-%' order by p.slug")).rows;
  assert.deepEqual(r, [{ pub: "live", stage: null, published: true }, { pub: "never", stage: "draft", published: false }]);
  assert.equal((await db.query("select count(*)::int n from posts")).rows[0].n, 2);
  assert.equal((await db.query("select role from members where user_id = $1", [admin.id])).rows[0].role, "admin");
  assert.equal((await db.query("select role from members where user_id = $1", [moi.id])).rows[0].role, null);
});

test("khách chỉ đọc được bài đã đăng, không đọc hay ghi được gì khác", async () => {
  assert.deepEqual((await hoi(null, "select slug from posts")).map((x) => x.slug), ["cu-dang"]);
  for (const t of ["articles", "article_history", "article_notes", "members", "role_perms", "hashtags", "channel_posts", "channel_schedule", "settings", "page_views", "view_keys"])
    await chan(hoi(null, `select * from ${t}`), /permission denied/);
  await chan(hoi(null, "update posts set title = 'x'"), /permission denied/);
  await chan(goi(null, "article_create", "a", "a", "song"), /permission denied/);
  await chan(goi(null, "can", "admin:access"), /permission denied/);
  await chan(goi(null, "view_stats", 7), /permission denied/);
});

test("tài khoản chưa có vai trò chỉ thấy dòng của mình", async () => {
  assert.equal((await hoi(moi, "select * from members")).length, 1);
  assert.equal((await hoi(moi, "select * from articles")).length, 0);
  assert.equal((await hoi(moi, "select * from posts")).length, 1);
  await chan(goi(moi, "article_create", "a", "a", "song"), KHONG_QUYEN);
  await chan(goi(moi, "member_set", moi.id, "admin", ""), KHONG_QUYEN);
});

test("không ai ghi thẳng vào bảng hay gọi hàm nội bộ được", async () => {
  for (const ai of [admin, btv, tt]) {
    await chan(hoi(ai, "update posts set published = true"), /permission denied/);
    await chan(hoi(ai, "insert into articles (slug) values ('x')"), /permission denied/);
    await chan(hoi(ai, "update members set role = 'admin'"), /permission denied/);
    await chan(hoi(ai, "insert into role_perms values ('btv','roles:manage')"), /permission denied/);
    await chan(goi(ai, "push_live", 1, null), /permission denied/);
    await chan(goi(ai, "log_it", 1, "x", null), /permission denied/);
  }
});

test("luồng đầy đủ: nháp → biên tập → kiểm tra → duyệt → đăng", async () => {
  const id = await taoBai(btv, "review");
  let b = await bai(id);
  assert.equal(await khachThay(b.slug), false);
  await goi(btv, "article_move", id, "approval");
  await chan(goi(btv, "article_approve", id, null), KHONG_QUYEN);
  await chan(goi(btv, "article_move", id, "draft"), KHONG_QUYEN);
  await chan(goi(btv, "article_save", id, (await bai(id)).rev, b.slug, DU), /bị khóa/);
  await chan(goi(tt, "article_approve", id, null), KHONG_QUYEN);
  await goi(admin, "article_approve", id, null);
  b = await bai(id);
  assert.equal(b.pub, "live"); assert.equal(b.work, null); assert.equal(b.pupd, null);
  assert.equal(await khachThay(b.slug), true);
  assert.deepEqual(b.prefs, [{ url: "https://a.b", name: "Báo A" }], "trạng thái nguồn nội bộ không lộ ra web");
  const cot = Object.keys((await hoi(null, "select * from posts limit 1"))[0]);
  assert.ok(!cot.includes("note") && !cot.includes("reviewer"));
});

test("bản sửa không đổi bản trên web cho tới khi duyệt, giữ nguyên đường dẫn và ngày đăng", async () => {
  const id = await taoBai(btv, "live"); const goc = await bai(id);
  await goi(btv, "article_start_update", id);
  await goi(btv, "article_save", id, (await bai(id)).rev, "duong-dan-khac", { ...DU, title: "Đã sửa" });
  let b = await bai(id);
  assert.equal(b.slug, goc.slug); assert.equal(b.ptitle, goc.ptitle);
  await goi(btv, "article_move", id, "review"); await goi(btv, "article_move", id, "approval");
  await chan(goi(admin, "article_approve", id, mai()), /không hẹn giờ/);
  await goi(admin, "article_approve", id, null);
  b = await bai(id);
  assert.equal(b.ptitle, "Đã sửa"); assert.equal(+b.publish_at, +goc.publish_at); assert.ok(b.pupd);
});

test("hẹn giờ: khách chưa thấy, tới giờ mới thấy, đổi và hủy lịch được", async () => {
  const id = await taoBai(btv, "approval");
  await chan(goi(admin, "article_approve", id, new Date(Date.now() - 1e3).toISOString()), /tương lai/);
  await goi(admin, "article_approve", id, mai());
  let b = await bai(id);
  assert.equal(b.published, true); assert.equal(await khachThay(b.slug), false);
  assert.equal((await hoi(btv, "select 1 from posts where slug = $1", [b.slug])).length, 1);
  await chan(goi(admin, "article_set_pub", id, "unpublished"), /hẹn giờ/);
  await chan(goi(btv, "article_schedule", id, null), KHONG_QUYEN);
  await goi(admin, "article_schedule", id, new Date(Date.now() + 2 * 864e5).toISOString());
  await db.query("update posts set publish_at = now() - interval '1 second' where slug = $1", [b.slug]); // giả lập đã tới giờ
  assert.equal(await khachThay(b.slug), true);
  const id2 = await taoBai(btv, "approval");
  await goi(admin, "article_approve", id2, mai()); await goi(admin, "article_unschedule", id2);
  b = await bai(id2);
  assert.equal(b.pub, "never"); assert.equal(b.stage, "approval"); assert.equal(await khachThay(b.slug), false);
  await goi(admin, "article_approve", id2, mai()); await goi(admin, "article_schedule", id2, null);
  assert.equal(await khachThay(b.slug), true);
});

test("gỡ, đăng lại, lưu trữ, khôi phục", async () => {
  const id = await taoBai(btv, "live"), { slug } = await bai(id);
  await chan(goi(btv, "article_set_pub", id, "unpublished"), KHONG_QUYEN);
  await goi(admin, "article_set_pub", id, "unpublished"); assert.equal(await khachThay(slug), false);
  await goi(admin, "article_set_pub", id, "live"); assert.equal(await khachThay(slug), true);
  await goi(admin, "article_set_pub", id, "archived"); assert.equal(await khachThay(slug), false);
  await chan(goi(admin, "article_set_pub", id, "live"), /Không đổi/);
  await goi(admin, "article_set_pub", id, "unpublished"); assert.equal((await bai(id)).pub, "unpublished");
  // gỡ rồi hẹn giờ đăng lại, sau đó hủy lịch: vẫn là bài đã gỡ, đường dẫn vẫn khóa
  await goi(btv, "article_start_update", id); await goi(btv, "article_move", id, "review"); await goi(btv, "article_move", id, "approval");
  await goi(admin, "article_approve", id, mai()); await goi(admin, "article_unschedule", id);
  const b = await bai(id); assert.equal(b.pub, "unpublished"); assert.ok(b.live); assert.equal(await khachThay(slug), false);
});

test("trả lại, từ chối, nhận xét, hủy bản sửa, khôi phục phiên bản", async () => {
  const id = await taoBai(btv, "approval");
  await chan(goi(admin, "article_send_back", id, " ", false), /lý do/);
  await goi(admin, "article_send_back", id, "Thêm nguồn", false); assert.equal((await bai(id)).stage, "editing");
  await goi(btv, "article_move", id, "review"); await goi(btv, "article_move", id, "approval");
  await goi(admin, "article_send_back", id, "Trùng bài", true);
  let b = await bai(id); assert.equal(b.stage, "draft"); assert.equal(b.rejected, "Trùng bài");
  assert.equal((await hoi(btv, "select body from article_notes where article_id = $1", [id])).length, 2);
  await goi(btv, "article_save", id, b.rev, b.slug, { ...DU, title: "Bản hai" });
  const h = (await db.query("select id from article_history where article_id = $1 and snap->>'title' like 'Bài thử%' order by id desc limit 1", [id])).rows[0];
  await goi(btv, "article_restore", id, h.id); assert.match((await bai(id)).work.title, /^Bài thử/);
  const l = await taoBai(btv, "live"); await goi(btv, "article_start_update", l); await goi(btv, "article_discard", l);
  b = await bai(l); assert.equal(b.work, null); assert.equal(b.pub, "live");
  await chan(goi(btv, "article_delete", l), /Chỉ xóa được bản nháp/);
  await goi(btv, "article_delete", id); assert.equal(await bai(id), undefined);
});

test("hai người sửa cùng bài: người lưu sau được báo", async () => {
  const id = await taoBai(btv), b = await bai(id);
  await goi(btv, "article_save", id, b.rev, b.slug, { ...DU, title: "A" });
  await chan(goi(admin, "article_save", id, b.rev, b.slug, { ...DU, title: "B" }), /Có người vừa thay đổi/);
});

test("bài giao cho người khác thì Biên tập viên không sửa được; Truyền thông không sửa bài", async () => {
  const id = await taoBai(admin), b = await bai(id);
  await chan(goi(btv, "article_save", id, b.rev, b.slug, DU), KHONG_QUYEN);
  await chan(goi(tt, "article_save", id, b.rev, b.slug, DU), KHONG_QUYEN);
  await chan(goi(tt, "article_create", "a", "a", "song"), KHONG_QUYEN);
  await goi(admin, "article_assign", id, btv.id);
  await goi(btv, "article_save", id, (await bai(id)).rev, b.slug, { ...DU, title: "Được giao" });
  await chan(goi(admin, "article_assign", id, moi.id), /chưa có vai trò/);
});

test("bài thiếu nội dung không gửi duyệt được, đường dẫn xấu hoặc trùng bị chặn", async () => {
  const id = await goi(btv, "article_create", "Thiếu", "thieu", "radar"); await goi(btv, "article_move", id, "review");
  await chan(goi(btv, "article_move", id, "approval"), /Còn thiếu: tiểu mục, ảnh bìa, tóm tắt, nội dung/);
  const b = await bai(id);
  for (const s of ["Có Dấu", "a--b", "../x", ""]) await chan(goi(btv, "article_save", id, b.rev, s, DU), /Đường dẫn/);
  await chan(goi(btv, "article_save", id, b.rev, "cu-dang", DU), /đã có bài khác/);
  await chan(goi(btv, "article_save", id, b.rev, "ket-ban-o-truong-moi", DU), /đã có bài khác/); // bài cũ trong mã web
  const id2 = await goi(btv, "article_create", "Kết bạn", "ket-ban-o-truong-moi", "la-ban");
  assert.equal((await bai(id2)).slug, "ket-ban-o-truong-moi-2");
});

test("dữ liệu lạ bị làm sạch", async () => {
  const id = await taoBai(btv), b = await bai(id);
  await goi(btv, "article_save", id, b.rev, b.slug, { ...DU, cover: "javascript:alert(1)", section: "la", tags: "khong-phai-mang", refs: [{ name: "x", url: "javascript:1", status: "zz" }], hack: 1 });
  const w = (await bai(id)).work;
  assert.equal(w.cover, ""); assert.equal(w.section, ""); assert.deepEqual(w.tags, []); assert.equal(w.hack, undefined);
  assert.deepEqual(w.refs, [{ url: "", date: "", name: "x", status: "new" }]);
});

test("ghim bài, hashtag, kênh, lịch đăng, cài đặt đúng quyền", async () => {
  const id = await taoBai(btv, "live");
  await goi(admin, "article_pin", id, true); await chan(goi(btv, "article_pin", id, false), KHONG_QUYEN);
  await hoi(btv, "insert into hashtags values ('Thử')"); await chan(hoi(tt, "insert into hashtags values ('Thử 2')"), KHONG_QUYEN);
  await hoi(tt, "insert into channel_posts (article_id, channel, body) values ($1,'fb','a')", [id]);
  await chan(hoi(tt, "update channel_posts set status = 'approved'"), KHONG_QUYEN);
  await hoi(admin, "update channel_posts set status = 'approved'");
  await hoi(tt, "insert into channel_schedule (article_id, channel, at) values ($1,'fb',now())", [id]);
  await chan(hoi(btv, "insert into channel_schedule (article_id, channel, at) values ($1,'fb',now())", [id]), KHONG_QUYEN);
  await hoi(btv, "update settings set value = '3'"); assert.equal((await db.query("select value from settings")).rows[0].value, 12);
  await hoi(admin, "update settings set value = '6'"); assert.equal((await db.query("select value from settings")).rows[0].value, 6);
});

test("đổi quyền có hiệu lực ngay, quản trị viên không tự khóa mình", async () => {
  await chan(goi(btv, "perm_set", "btv", "content:publish", true), KHONG_QUYEN);
  await chan(goi(admin, "perm_set", "admin", "roles:manage", false), /bị khóa/);
  await chan(goi(admin, "member_set", admin.id, "btv", ""), /Không tự đổi/);
  await goi(admin, "perm_set", "btv", "draft:write", false);
  await chan(goi(btv, "article_create", "a", "a", "song"), KHONG_QUYEN);
  await goi(admin, "perm_set", "btv", "draft:write", true);
});

test("đếm lượt xem: chỉ nhận trang có thật, chỉ người có quyền xem được", async () => {
  await goi(null, "count_view", "trang:radar", "direct"); await goi(null, "count_view", "trang:radar", "direct");
  await goi(null, "count_view", "ket-ban-o-truong-moi", "search"); await goi(null, "count_view", "cu-dang", "social");
  await goi(null, "count_view", "rac-" + "x".repeat(50), "direct"); await goi(null, "count_view", "cu-nhap", "direct"); await goi(null, "count_view", "trang:radar", "la");
  const s = await goi(btv, "view_stats", 7);
  assert.equal(s.total, 4); assert.equal(s.pages.length, 3); assert.equal(s.pages[0].title, "Radar 24/7"); assert.equal(s.days.length, 1);
  await chan(goi(moi, "view_stats", 7), KHONG_QUYEN);
});

test("bình luận: gửi thì nằm chờ, duyệt mới hiện, chỉ người có quyền duyệt được", async () => {
  const B = "ket-ban-o-truong-moi", web = () => hoi(null, "select id, ten, noi_dung from binh_luan where bai = $1 order by id desc", [B]);
  await goi(null, "comment_add", B, "  Mây   Nhỏ ", "\n Bài hay quá \n\n\n cảm ơn tòa soạn "); await goi(null, "comment_add", B, "Mây Nhỏ", "Bài hay quá \n\n\n cảm ơn tòa soạn"); await goi(null, "comment_add", "cu-dang", "Sao", "Hay");
  const ds = await hoi(admin, "select * from binh_luan order by id");
  assert.deepEqual(ds.map((x) => [x.bai, x.ten, x.noi_dung, x.trang_thai]), [[B, "Mây Nhỏ", "Bài hay quá \ncảm ơn tòa soạn", "cho"], ["cu-dang", "Sao", "Hay", "cho"]]);
  assert.deepEqual(await web(), []);
  // khách: không gửi được vào bài lạ, bài nháp, trang; không ghi thẳng, không đọc cột nội bộ, không tự duyệt
  for (const x of ["khong-co", "cu-nhap", "trang:radar", null]) await chan(goi(null, "comment_add", x, "A", "b"), /Không tìm thấy bài/);
  for (const [t, n] of [["", "b"], ["x".repeat(41), "b"], ["A", " \n "], ["A", "x".repeat(501)], [null, null]]) await chan(goi(null, "comment_add", B, t, n), /tối đa/);
  await chan(hoi(null, "insert into binh_luan (bai, ten, noi_dung, trang_thai) values ('cu-dang','A','b','hien')"), /permission denied/);
  await chan(hoi(null, "select trang_thai from binh_luan"), /permission denied/); await chan(hoi(null, "select * from binh_luan"), /permission denied/);
  await chan(goi(null, "comment_set", ds[0].id, "hien"), /permission denied/); await chan(goi(null, "comment_delete", ds[0].id), /permission denied/);
  // thành viên chưa được giao quyền
  for (const ai of [btv, tt, moi]) { assert.deepEqual(await hoi(ai, "select * from binh_luan"), []); await chan(goi(ai, "comment_set", ds[0].id, "hien"), KHONG_QUYEN); await chan(goi(ai, "comment_delete", ds[0].id), KHONG_QUYEN); }
  await chan(hoi(admin, "update binh_luan set trang_thai = 'hien'"), /permission denied/); await chan(goi(admin, "comment_set", ds[0].id, "cho"), /không đúng/);
  await goi(admin, "comment_set", ds[0].id, "hien"); assert.deepEqual((await web()).map((x) => x.ten), ["Mây Nhỏ"]);
  const [r] = await hoi(admin, "select xu_ly_boi, xu_ly_luc from binh_luan where id = $1", [ds[0].id]); assert.equal(r.xu_ly_boi, admin.id); assert.ok(r.xu_ly_luc);
  await goi(admin, "comment_set", ds[0].id, "an"); assert.deepEqual(await web(), []);
  await goi(admin, "perm_set", "btv", "comments:moderate", true); await goi(btv, "comment_set", ds[0].id, "hien"); await goi(btv, "comment_delete", ds[0].id); assert.deepEqual(await web(), []);
  await chan(goi(btv, "comment_set", ds[0].id, "hien"), /vừa bị xóa/);
  // chạy lại file SQL: giữ bình luận và giữ quyền đã chỉnh
  await goi(admin, "perm_set", "admin", "comments:moderate", false); await nangCap(db);
  assert.deepEqual((await db.query("select role from role_perms where perm = 'comments:moderate'")).rows, [{ role: "btv" }]); assert.equal((await db.query("select count(*)::int n from binh_luan")).rows[0].n, 1);
  await goi(admin, "perm_set", "admin", "comments:moderate", true); await goi(admin, "perm_set", "btv", "comments:moderate", false);
});

test("bình luận: gửi dồn dập thì bị chặn", async () => {
  await db.query("delete from binh_luan"); await db.query("insert into binh_luan (bai, ten, noi_dung) select 'cu-dang', 'A', 'x' || g from generate_series(1, 20) g");
  await chan(goi(null, "comment_add", "cu-dang", "B", "một phút quá 20"), /quá nhiều/);
  await db.query("update binh_luan set tao_luc = now() - interval '5 minutes'"); await goi(null, "comment_add", "cu-dang", "B", "lại gửi được");
  await db.query("insert into binh_luan (bai, ten, noi_dung, tao_luc) select 'cu-dang', 'C', 'y' || g, now() - interval '1 hour' from generate_series(1, 479) g");
  await chan(goi(null, "comment_add", "cu-dang", "B", "hàng chờ đầy"), /quá nhiều/); await db.query("delete from binh_luan");
});

test("kho ảnh: người viết tải lên được, Truyền thông và khách thì không", async () => {
  await hoi(btv, "insert into storage.objects (bucket_id, name) values ('media','a.webp')");
  await chan(hoi(tt, "insert into storage.objects (bucket_id, name) values ('media','b.webp')"), KHONG_QUYEN);
  await chan(hoi(null, "insert into storage.objects (bucket_id, name) values ('media','b.webp')"), KHONG_QUYEN);
  assert.equal((await hoi(tt, "delete from storage.objects returning 1")).length, 0);
  assert.equal((await hoi(btv, "delete from storage.objects returning 1")).length, 1);
});

test("quay lại CMS cũ: quản trị viên ghi thẳng được, người khác thì không", async () => {
  await quayLai(db);
  assert.equal((await hoi(admin, "update posts set title = title where slug = 'cu-dang' returning 1")).length, 1);
  assert.equal((await hoi(btv, "update posts set title = 'x' where slug = 'cu-dang' returning 1")).length, 0);
  await nangCap(db);
  await chan(hoi(admin, "update posts set title = 'x'"), /permission denied/);
});

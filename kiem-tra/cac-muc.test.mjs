import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { khoiDong } from "./may-chu-gia.mjs";
import { gieo } from "./du-lieu-mau.mjs";
import { moChrome, nguoiDung } from "./chrome.mjs";
import { NGUOI } from "./csdl.mjs";

let m, br, admin, btv, tt, moi;
const menu = (u) => u.p.$$eval(".ben nav a > span", (x) => x.map((s) => s.innerText).filter(Boolean));
const hoi = async (q, ...p) => (await m.db.query(q, p)).rows;
before(async () => {
  [m, br] = await Promise.all([khoiDong({ dist: fileURLToPath(new URL("../dist-thu", import.meta.url)) }), moChrome()]); await gieo(m.db);
  [admin, btv, tt, moi] = await Promise.all([0, 1, 2, 3].map(() => nguoiDung(br, m.url)));
  await Promise.all([admin.vao(NGUOI.admin), btv.vao(NGUOI.btv), tt.vao(NGUOI.tt), moi.vao(NGUOI.moi)]);
});
after(async () => { await br?.close(); await m?.tat(); });

test("mỗi vai trò chỉ thấy mục của mình", async () => {
  assert.equal((await menu(admin)).length, 12);
  assert.deepEqual(await menu(btv), ["Tổng quan", "Kho nội dung", "Hàng chờ biên tập", "Chuyên mục / Hashtag", "Media", "SEO", "Analytics", "Lưu trữ / Cài đặt"]);
  assert.deepEqual(await menu(tt), ["Tổng quan", "Phát hành đa kênh", "Analytics", "Lưu trữ / Cài đặt"]);
  await moi.doi("Tài khoản chưa được giao vai trò");
  await tt.toi("thanh-vien"); await tt.doi("không dùng mục này");
});

test("giao vai trò và đổi quyền có tác dụng thật", async () => {
  await admin.toi("thanh-vien"); await admin.go("Vai trò của " + NGUOI.moi.email, "btv"); await admin.doi("Đã lưu"); await moi.bam("Tải lại"); await moi.doi("Kho nội dung");
  await admin.p.evaluate(() => document.querySelector('[aria-label="Biên tập viên: Phát hành đa kênh"]').click()); await admin.p.waitForFunction(() => document.querySelector('[aria-label="Biên tập viên: Phát hành đa kênh"]').checked);
  await moi.p.reload(); await moi.doi("Phát hành đa kênh");
  assert.equal(await admin.p.$eval('[aria-label="Quản trị viên: Quản lý thành viên, quyền, sao lưu"]', (x) => x.disabled), true);
});

test("Tổng quan đếm đúng và dẫn tới kho đã lọc", async () => {
  await admin.toi("tong-quan"); await admin.doi("Lượt xem 7 ngày");
  const o = Object.fromEntries(await admin.p.$$eval(".o-so", (x) => x.map((e) => [e.querySelector("span").innerText, e.querySelector("b").innerText])));
  assert.equal(o["Đang công khai"], "2"); assert.equal(o["Đã hẹn giờ"], "1"); assert.equal(o["Chờ duyệt"], "1"); assert.equal(o["Tới giờ, cần đăng"], "1"); assert.equal(o["Nguồn cần kiểm tra lại"], "1");
  await admin.bam("1\nChờ duyệt").catch(() => admin.toi("kho/approval")); await admin.doi("1 / 7 bài");
});

test("Kho: tìm không dấu, lọc chuyên mục", async () => {
  await admin.toi("kho/"); await admin.go("Tìm tiêu đề, tác giả", "den ong sao"); await admin.doi("1 / 7 bài"); await admin.go("Tìm tiêu đề, tác giả", ""); await admin.go("Chuyên mục", "kham-pha/Lịch sử"); await admin.p.waitForFunction(() => /\d+ \/ 7 bài/.test(document.body.innerText));
});

test("Kho: Radar có đủ tiểu mục như web", async () => {
  await admin.toi("kho/"); const x = await admin.p.$$eval('optgroup[label="Radar 24/7"] option', (o) => o.map((e) => e.innerText.trim()));
  for (const t of ["Giao thông", "Thể thao"]) assert.ok(x.includes(t), x.join());
});

test("Bình luận: duyệt, ẩn, xóa; người không có quyền không thấy mục", async () => {
  const cua = async (ten) => (await hoi("select trang_thai from binh_luan where ten = $1", ten))[0]?.trang_thai;
  const nut = (ten, chu) => admin.p.evaluate((t, c) => { const h = [...document.querySelectorAll(".binh-luan li")].find((r) => r.querySelector("b")?.innerText === t); [...h.querySelectorAll("button")].find((b) => b.innerText.trim() === c || b.getAttribute("aria-label") === c).click(); }, ten, chu);
  await admin.toi("binh-luan"); await admin.doi("Chờ duyệt (2)"); await admin.doi("Đang hiện trên web (1)"); await admin.doi("Chuyển trường, làm sao để có bạn mới?"); await admin.doi("Bài mẫu: năm cách ôn thi");
  assert.match(await admin.p.$eval('.ben a[href="#/binh-luan"]', (a) => a.innerText), /2/);
  await nut("Mèo Ngủ Ngày", "Duyệt"); await admin.doi("Đang hiện trên web (2)"); assert.equal(await cua("Mèo Ngủ Ngày"), "hien");
  await nut("Sao Băng", "Ẩn"); await admin.doi("Đã ẩn (1)"); assert.equal(await cua("Sao Băng"), "an");
  await nut("Gió", "Xóa bình luận của Gió"); await admin.bam("Xóa"); await admin.doi("Chờ duyệt (0)"); assert.equal(await cua("Gió"), undefined);
  await btv.toi("binh-luan"); await btv.doi("không dùng mục này");
});

test("Hashtag: thêm, không cho trùng, xóa", async () => {
  await btv.toi("chuyen-muc"); await btv.go("Thêm hashtag", "#Du học"); await btv.bam("Thêm"); await btv.doi("#Du học");
  await btv.go("Thêm hashtag", "du HỌC"); await btv.bam("Thêm"); await btv.doi("Hashtag này đã có rồi"); await btv.bam("Xóa hashtag Du học"); await btv.p.waitForFunction(() => !document.body.innerText.includes("#Du học"));
});

test("SEO: chỉ ra bài lỗi", async () => { await admin.toi("seo"); await admin.doi("Bài cần sửa SEO"); const c = await admin.p.$eval("table", (t) => t.innerText); assert.match(c, /đèn ông sao[\s\S]*Chưa có mô tả SEO/); assert.ok(!c.includes("ôn thi")); });

test("Phát hành đa kênh: đánh dấu đã đăng, dựng bản kênh, xếp lịch, link UTM", async () => {
  await tt.toi("phat-hanh"); await tt.doi("Tới giờ đăng lên Facebook"); await tt.bam("Đã đăng"); await tt.doi("Đã đánh dấu đã đăng");
  const [bai] = await hoi("select id from articles where slug = 'bai-mau-on-thi'");
  await tt.p.evaluate((v) => { const s = [...document.querySelectorAll("main select")].at(-1); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, v); s.dispatchEvent(new Event("change", { bubbles: true })); }, String(bai.id));
  await tt.bam("Dựng bản nháp ba kênh"); await tt.doi("Đã dựng bản nháp cho ba kênh");
  const k = await hoi("select channel, body, status from channel_posts order by channel"); assert.equal(k.length, 3); assert.match(k[0].body, /#HocDuong #KyNang #MeoVat[\s\S]*bai=bai-mau-on-thi&utm_source=facebook/);
  await tt.p.evaluate(() => { document.querySelector(".kenh").open = true; });
  assert.equal(await tt.p.$eval('.kenh option[value="approved"]', (o) => o.disabled), true);
  await tt.go("Nội dung Facebook", "Bản đã sửa"); await tt.go("Trạng thái", "pending"); await tt.bam("Lưu bản Facebook", ".kenh"); await tt.doi("Đã lưu bản Facebook");
  assert.deepEqual((await hoi("select body, status from channel_posts where channel = 'fb'"))[0], { body: "Bản đã sửa", status: "pending" });
});

test("Analytics: tổng khớp dữ liệu", async () => {
  await admin.toi("analytics"); await admin.doi("Lượt xem theo ngày"); const [{ n }] = await hoi("select sum(n)::int n from page_views where day > (now() at time zone 'Asia/Ho_Chi_Minh')::date - 28");
  assert.equal(await admin.p.$eval(".so-lon b", (b) => b.innerText), n.toLocaleString("vi-VN")); assert.equal(await admin.p.$$eval(".cac-cot > div", (x) => x.length), 28);
  await admin.go("Khoảng thời gian", "365"); await admin.doi("Lượt xem theo tuần");
});

test("Cài đặt: đổi số tháng nhắc", async () => { await admin.toi("cai-dat"); await admin.go("Nhắc khi bài quá bao nhiêu tháng chưa sửa", "6"); await admin.bam("Lưu"); await admin.doi("Đã lưu"); assert.equal((await hoi("select value from settings"))[0].value, 6); assert.ok(!(await btv.toi("cai-dat"), await btv.chu()).includes("Sao lưu")); });

test("điện thoại: mọi mục không tràn ngang, menu mở được", async () => {
  const dt = await nguoiDung(br, m.url, { rong: 375, cao: 812 }); await dt.vao(NGUOI.admin);
  const [{ id }] = await hoi("select id from articles where slug = 'bai-mau-gap-ao'"), tran = [];
  for (const muc of ["tong-quan", "kho", "hang-cho", "phe-duyet", "binh-luan", "chuyen-muc", "media", "thanh-vien", "seo", "phat-hanh", "analytics", "cai-dat", "bai/" + id]) { await dt.toi(muc); await new Promise((r) => setTimeout(r, 150)); const w = await dt.p.evaluate(() => document.documentElement.scrollWidth); if (w > 375) tran.push(`${muc}: ${w}px`); }
  assert.deepEqual(tran, []); await dt.bam("Mở menu"); await dt.p.waitForSelector(".ben.mo"); assert.deepEqual(dt.loi, []);
});
test("không có lỗi nào trong bảng điều khiển trình duyệt", () => assert.deepEqual([...admin.loi, ...btv.loi, ...tt.loi, ...moi.loi], []));

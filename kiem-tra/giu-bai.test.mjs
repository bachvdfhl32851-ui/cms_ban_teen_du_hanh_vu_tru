import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { khoiDong, MAT_KHAU } from "./may-chu-gia.mjs";
import { moChrome, nguoiDung } from "./chrome.mjs";
import { NGUOI } from "./csdl.mjs";

let m, br, a, b, id;
const tieuDe = async (u) => (await u.o("Tiêu đề")).evaluate((x) => x.value);
const bai = async () => (await m.db.query("select * from articles where id = $1", [id])).rows[0];
before(async () => {
  [m, br] = await Promise.all([khoiDong({ dist: fileURLToPath(new URL("../dist-thu", import.meta.url)) }), moChrome()]); a = await nguoiDung(br, m.url); b = await nguoiDung(br, m.url);
  await a.vao(NGUOI.admin); await a.toi("kho"); await a.go("Tiêu đề", "Bài gốc"); await a.bam("Tạo bản nháp"); await a.doi("Trình soạn bài"); id = await a.id();
});
after(async () => { await br?.close(); await m?.tat(); });

test("sai mật khẩu thì báo rõ", async () => { await b.p.goto(m.url); await b.go("Email", NGUOI.btv.email); await b.go("Mật khẩu", "sai"); await b.bam("Đăng nhập", "form"); await b.doi("Email hoặc mật khẩu chưa đúng"); });

test("lỡ tải lại trang khi chưa lưu: bài viết dở vẫn còn", async () => {
  await a.go("Tiêu đề", "Viết dở"); await a.doi("đã giữ tạm trên máy này"); await a.p.reload(); await a.doi("Đã khôi phục phần bạn viết dở");
  assert.equal(await tieuDe(a), "Viết dở"); assert.equal((await bai()).work.title, "Bài gốc");
});

test("máy chủ hỏng khi bấm Lưu: báo lỗi, bài vẫn còn, lưu lại được", async () => {
  m.dieuKhien.hong = true; await a.bam("Lưu", ".chan-form"); await a.p.waitForSelector(".toast.xau"); assert.equal(await tieuDe(a), "Viết dở");
  m.dieuKhien.hong = false; await a.bam("Lưu", ".chan-form"); await a.doi("Đã lưu"); assert.equal((await bai()).work.title, "Viết dở");
});

test("gõ tiếp trong lúc đang lưu thì phần mới gõ không mất", async () => {
  await a.go("Tiêu đề", "Lần một"); m.dieuKhien.tre = 400; await a.bam("Lưu", ".chan-form"); await a.go("Tiêu đề", "Lần hai"); m.dieuKhien.tre = 0;
  await a.p.waitForFunction(() => !document.querySelector(".chay")); assert.equal(await tieuDe(a), "Lần hai"); assert.equal((await bai()).work.title, "Lần một");
  await a.bam("Lưu", ".chan-form"); await a.doi("Đã lưu"); assert.equal((await bai()).work.title, "Lần hai");
});

test("hết phiên đăng nhập khi đang viết: đăng nhập lại thì bài còn nguyên", async () => {
  await a.go("Tiêu đề", "Viết lúc hết phiên"); m.dieuKhien.hetPhien = true;
  await a.p.evaluate(() => { const k = "cms-ban-teen", s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1; localStorage.setItem(k, JSON.stringify(s)); });
  await a.p.reload(); await a.doi("Đăng nhập"); m.dieuKhien.hetPhien = false;
  await a.go("Email", NGUOI.admin.email); await a.go("Mật khẩu", MAT_KHAU); await a.bam("Đăng nhập", "form"); await a.doi("Đã khôi phục phần bạn viết dở");
  assert.equal(await tieuDe(a), "Viết lúc hết phiên"); await a.bam("Lưu", ".chan-form"); await a.doi("Đã lưu");
});

test("hai người cùng sửa: người lưu sau được hỏi, không ghi đè âm thầm", async () => {
  await a.go("Người được giao", ""); await a.doi("Đã giao bài");
  await b.p.goto("about:blank"); await b.vao(NGUOI.btv); await b.toi("bai/" + id); await b.doi("Trình soạn bài");
  await b.go("Tiêu đề", "Của B"); await a.go("Tiêu đề", "Của A"); await a.bam("Lưu", ".chan-form"); await a.doi("Đã lưu");
  await b.bam("Lưu", ".chan-form"); await b.doi("Có người vừa thay đổi bài này trong lúc bạn đang viết");
  assert.equal(await tieuDe(b), "Của B"); assert.equal((await bai()).work.title, "Của A");
  await b.bam("Giữ bản của tôi"); await b.bam("Lưu", ".chan-form"); await b.doi("Đã lưu"); assert.equal((await bai()).work.title, "Của B");
});

test("xóa bản nháp", async () => { await b.bam("Xóa nháp", ".chan-form"); await b.bam("Xóa"); await b.doi("Kho đang trống"); assert.equal(await bai(), undefined); });
test("không có lỗi nào trong bảng điều khiển trình duyệt", () => assert.deepEqual([...a.loi, ...b.loi].filter((x) => !/AuthApiError|JSHandle|^Object$/.test(x)), []));

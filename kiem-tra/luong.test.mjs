import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { khoiDong } from "./may-chu-gia.mjs";
import { moChrome, nguoiDung } from "./chrome.mjs";
import { NGUOI } from "./csdl.mjs";

let m, br, btv, admin, id;
const bai = async () => (await m.db.query("select a.*, p.published, p.publish_at, p.title ptitle, p.pinned from articles a left join posts p on p.id = a.post_id where a.id = $1", [id])).rows[0];
before(async () => { [m, br] = await Promise.all([khoiDong({ dist: fileURLToPath(new URL("../dist-thu", import.meta.url)) }), moChrome()]); btv = await nguoiDung(br, m.url); admin = await nguoiDung(br, m.url); await btv.vao(NGUOI.btv); await admin.vao(NGUOI.admin); });
after(async () => { await br?.close(); await m?.tat(); });

test("Biên tập viên tạo nháp, soạn bài, tải ảnh, lưu", async () => {
  await btv.toi("kho"); await btv.doi("Kho đang trống");
  await btv.go("Tiêu đề", "Đèn ông sao từ vỏ hộp sữa"); await btv.go("Chuyên mục", "song"); await btv.bam("Tạo bản nháp");
  await btv.doi("Trình soạn bài"); id = await btv.id();
  assert.equal((await bai()).slug, "den-ong-sao-tu-vo-hop-sua");
  await btv.go("Tiêu đề", "Đèn ông sao từ vỏ hộp"); // đường dẫn tự đổi theo tiêu đề khi chưa đăng
  assert.equal(await (await btv.o("Đường dẫn")).evaluate((x) => x.value), "den-ong-sao-tu-vo-hop");
  await btv.go("Tiểu mục", "Khéo tay hay làm"); await btv.go("Tóm tắt", "Làm đèn chơi Trung thu."); await btv.go("Tác giả", "Minh Anh");
  await btv.go("Nội dung", "Mở bài.\n\n## Chuẩn bị\n\n- Vỏ hộp\n- Kéo\n\n> Dễ lắm\n> — Bạn An\n\n@[Xem cách làm](https://youtu.be/dQw4w9WgXcQ)");
  // ảnh lớn 3000px phải được thu nhỏ và đổi sang WebP
  const png = await btv.p.evaluate(async () => { const c = Object.assign(document.createElement("canvas"), { width: 3000, height: 1500 }); const g = c.getContext("2d"); g.fillStyle = "#f80"; g.fillRect(0, 0, 3000, 1500); return c.toDataURL("image/png").split(",")[1]; });
  const { writeFileSync, mkdtempSync } = await import("node:fs"); const { tmpdir } = await import("node:os"); const { join } = await import("node:path");
  const tep = join(mkdtempSync(join(tmpdir(), "cms-")), "Ảnh bìa.png"); writeFileSync(tep, Buffer.from(png, "base64"));
  await (await btv.p.$(".bia input[type=file]")).uploadFile(tep);
  await btv.p.waitForSelector(".bia img");
  const co = await btv.p.$eval(".bia img", async (i) => { await i.decode(); return [i.naturalWidth, i.naturalHeight, i.src]; });
  assert.deepEqual(co.slice(0, 2), [1600, 800]); assert.match(co[2], /anh-bia\.webp$/);
  await btv.go("Mô tả ảnh", "Đèn ông sao màu cam"); await btv.bam("#Văn hóa"); await btv.bam("#Mẹo vặt");
  await btv.bam("Lưu", ".chan-form"); await btv.doi("Đã lưu");
  const w = (await bai()).work;
  assert.equal(w.title, "Đèn ông sao từ vỏ hộp"); assert.equal(w.tag, "Khéo tay hay làm"); assert.deepEqual(w.tags, ["Văn hóa", "Mẹo vặt"]); assert.match(w.cover, /\.webp$/);
});

test("xem trước đúng các loại khối", async () => {
  await btv.bam("Xem trước");
  const s = await btv.p.$eval(".xem-truoc article", (a) => ({ h2: a.querySelector("h2").innerText, li: a.querySelectorAll("ul li").length, cite: a.querySelector("cite").innerText, video: a.querySelector("iframe").src }));
  assert.deepEqual(s, { h2: "Chuẩn bị", li: 2, cite: "Bạn An", video: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" });
  await btv.bam("Viết", ".tab");
});

test("thao tác quy trình tự lưu phần đang viết; người viết không thấy nút duyệt", async () => {
  await btv.go("Tóm tắt", "Làm đèn chơi Trung thu, chỉ cần vỏ hộp sữa."); await btv.bam("Bắt đầu biên tập"); await btv.doi("Đã chuyển sang “Đang biên tập”");
  assert.match((await bai()).work.sapo, /chỉ cần vỏ hộp/);
  await btv.bam("Gửi kiểm tra nguồn & SEO"); await btv.bam("Đạt, gửi duyệt"); await btv.doi("Đang chờ người có quyền duyệt");
  assert.equal((await bai()).stage, "approval"); assert.ok(!(await btv.chu()).includes("Duyệt & đăng"));
  assert.equal(await btv.p.$eval("fieldset", (f) => f.disabled), true);
});

test("trả lại kèm nhận xét, sửa rồi gửi lại, duyệt và đăng", async () => {
  await admin.toi("phe-duyet"); await admin.p.reload(); await admin.doi("Chờ duyệt (1)");
  await admin.bam("Trả lại"); await admin.go("Cần sửa gì?", "Thêm bước dán giấy"); await admin.bam("Trả lại"); await admin.doi("Không có bài chờ duyệt");
  await btv.p.reload(); await btv.doi("Trả lại: Thêm bước dán giấy");
  await btv.bam("Gửi kiểm tra nguồn & SEO"); await btv.bam("Đạt, gửi duyệt"); await btv.doi("Đang chờ người có quyền duyệt");
  await admin.p.reload(); await admin.bam("Duyệt & đăng"); await admin.doi("Đăng ngay"); await admin.bam("Đăng lên web"); await admin.doi("Đã đăng lên web");
  const b = await bai(); assert.equal(b.pub, "live"); assert.equal(b.published, true);
});

test("bản sửa: web giữ nguyên tới khi duyệt; hủy được; khôi phục phiên bản cũ được", async () => {
  await btv.p.reload(); await btv.bam("Tạo bản sửa"); await btv.doi("Đây là bản sửa");
  assert.equal(await (await btv.o("Đường dẫn")).evaluate((x) => x.readOnly), true);
  await btv.go("Tiêu đề", "Tên mới"); await btv.bam("Lưu", ".chan-form"); await btv.doi("Đã lưu");
  assert.equal((await bai()).ptitle, "Đèn ông sao từ vỏ hộp");
  await btv.p.waitForFunction(() => document.querySelectorAll(".lich-su .nut").length > 1);
  await (await btv.p.$$(".lich-su .nut")).at(-1).click(); await btv.bam("Khôi phục"); await btv.doi("Đã khôi phục vào bản nháp");
  assert.notEqual((await bai()).work.title, "Tên mới");
  await btv.bam("Hủy bản sửa", ".chan-form"); await btv.bam("Hủy bản sửa"); await btv.doi("Đã hủy bản sửa");
  assert.equal((await bai()).work, null);
});

test("ghim, gỡ, đăng lại, lưu trữ, khôi phục", async () => {
  await admin.toi("bai/" + id); await admin.bam("Ghim lên đầu chuyên mục"); await admin.doi("Đã ghim"); assert.equal((await bai()).pinned, true);
  await admin.bam("Gỡ khỏi web"); await admin.bam("Gỡ bài"); await admin.doi("Đã gỡ bài khỏi web"); assert.equal((await bai()).published, false);
  await admin.bam("Đăng lại"); await admin.bam("Đăng lại"); await admin.doi("Đã đăng lại"); assert.equal((await bai()).published, true);
  await admin.bam("Lưu trữ"); await admin.bam("Lưu trữ"); await admin.doi("Đã lưu trữ"); assert.equal((await bai()).pub, "archived");
  await admin.toi("cai-dat"); await admin.doi("Bài đang lưu trữ (1)"); await admin.bam("Khôi phục"); await admin.doi("Đã khôi phục"); assert.equal((await bai()).pub, "unpublished");
});

test("kéo thả ở Hàng chờ và hẹn giờ", async () => {
  await admin.toi("kho"); await admin.go("Tiêu đề", "Bài kéo thả"); await admin.go("Chuyên mục", "radar"); await admin.bam("Tạo bản nháp"); await admin.doi("Trình soạn bài"); id = await admin.id();
  await admin.go("Tiểu mục", "Giáo dục"); await admin.go("Tóm tắt", "s"); await admin.go("Nội dung", "n"); await admin.bam("Chọn trong kho"); await (await admin.p.waitForSelector("dialog .kho-anh button")).click(); await admin.p.waitForSelector(".bia img");
  await admin.bam("Lưu", ".chan-form"); await admin.doi("Đã lưu"); await admin.toi("hang-cho"); await admin.doi("Bài kéo thả");
  const keo = (cot) => admin.p.evaluate((c) => { const t = document.querySelector(".the-bai[draggable=true]"), d = document.querySelectorAll(".cot")[c], dt = new DataTransfer(); const g = (el, k) => el.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, dataTransfer: dt })); g(t, "dragstart"); return new Promise((r) => setTimeout(() => { g(d, "dragover"); g(d, "drop"); r(); }, 60)); }, cot);
  await keo(3); await new Promise((r) => setTimeout(r, 200)); assert.equal((await bai()).stage, "draft", "không nhảy thẳng tới Chờ duyệt được");
  await keo(2); await admin.doi("Đã chuyển sang “Kiểm tra nguồn & SEO”"); await keo(3); await admin.doi("Đã chuyển sang “Chờ duyệt”"); assert.equal((await bai()).stage, "approval");
  await admin.toi("phe-duyet"); await admin.bam("Hẹn giờ"); await admin.go("Ngày giờ đăng", "2030-01-02T08:30"); await admin.bam("Hẹn giờ"); await admin.doi("Đã duyệt, chờ tới giờ (1)");
  assert.equal(new Date((await bai()).publish_at).getFullYear(), 2030);
  await admin.bam("Hủy lịch"); await admin.bam("Hủy lịch"); await admin.doi("Đã hủy lịch"); assert.equal((await bai()).stage, "approval");
});

test("không có lỗi nào trong bảng điều khiển trình duyệt", () => assert.deepEqual([...btv.loi, ...admin.loi], []));

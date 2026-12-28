// Chụp mọi màn hình CMS với dữ liệu mẫu: npm run build:thu && node kiem-tra/chup.mjs <thư mục lưu>
// Ảnh mẫu lấy từ repo web đặt cạnh repo này (../web-ban-teen).
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { khoiDong, MAT_KHAU } from "./may-chu-gia.mjs";
import { gieo } from "./du-lieu-mau.mjs";
import { moChrome, nguoiDung } from "./chrome.mjs";
import { NGUOI, voiVai } from "./csdl.mjs";

const noi = process.argv[2]; mkdirSync(noi, { recursive: true });
const anhWeb = (f) => fileURLToPath(new URL("../../web-ban-teen/public/img/photo/" + f, import.meta.url));
const BIA = { "bai-mau-on-thi": "goc-hoc-1.png", "bai-mau-den-ong-sao": "ly-nhua-1.jpg", "bai-mau-phong-doc": "goc-hoc-2.png", "bai-mau-troi-xanh": "geminids-ngam-sao.jpg", "bai-mau-ten-pho": "nha-san-4-mai-chau.jpg", "bai-mau-xin-loi": "mua-he-1.jpg", "bai-mau-lich-cu": "lich-kiem-tra.jpg" };
const [m, br] = await Promise.all([khoiDong({ dist: fileURLToPath(new URL("../dist-thu", import.meta.url)) }), moChrome(true)]);
const nghi = (ms) => new Promise((r) => setTimeout(r, ms));
const MAY = { rong: 1366, cao: 860, net: 1.5 }, DT = { rong: 390, cao: 844, net: 2 };
const co = (u, k, cao = k.cao) => u.p.setViewport({ width: k.rong, height: cao, deviceScaleFactor: k.net });
const moi = async (k) => { const u = await nguoiDung(br, m.url, k); u.p.setDefaultTimeout(20000); await co(u, k); return u; };
const yen = async (u) => { await u.p.waitForFunction(() => [...document.fonts].some((f) => f.family.includes("Be Vietnam Pro") && f.status === "loaded")); await nghi(200); await u.p.waitForNetworkIdle({ idleTime: 200, timeout: 4000 }).catch(() => {}); await u.p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter((i) => i.loading !== "lazy" && i.src).map((i) => i.decode().catch(() => {}))])); };
let dem = 0;
/* dai: kéo cửa sổ dài bằng cả trang để thanh bên và thanh Lưu nằm đúng chỗ */
async function chup(u, ten, { k = MAY, dai = true } = {}) {
  await u.p.mouse.move(k.rong - 2, 300); await u.p.evaluate(() => { document.querySelector(".toast button")?.click(); document.activeElement?.blur(); }); await yen(u);
  if (dai) { const h = await u.p.evaluate(() => document.documentElement.scrollHeight); if (h > k.cao) { await co(u, k, h); await nghi(150); await yen(u); } }
  await u.p.screenshot({ path: `${noi}/${ten}.png` }); dem++;
  if (dai) await co(u, k);
}

/* ---------- chuẩn bị dữ liệu mẫu ---------- */
await gieo(m.db);
const q = async (s, ...p) => (await m.db.query(s, p)).rows, id = async (slug) => (await q("select id from articles where slug = $1", slug))[0].id;
const goi = (ai, ham, ...p) => voiVai(m.db, ai.id, async (tx) => (await tx.query(`select public.${ham}(${p.map((_, i) => "$" + (i + 1)).join(",")}) kq`, p)).rows[0].kq);
const { admin, btv } = NGUOI;
const cu = await goi(btv, "article_create", "Bài mẫu: lịch kiểm tra học kỳ năm trước", "bai-mau-lich-cu", "radar");
await goi(btv, "article_save", cu, 2, "bai-mau-lich-cu", { title: "Bài mẫu: lịch kiểm tra học kỳ năm trước", section: "radar", tag: "Giáo dục", sapo: "Tóm tắt mẫu.", body: "Nội dung mẫu.", cover: "https://banteen.io.vn/x.jpg", author: "Minh Anh" });
await goi(btv, "article_move", cu, "review"); await goi(btv, "article_move", cu, "approval"); await goi(admin, "article_approve", cu, null); await goi(admin, "article_set_pub", cu, "archived");
await goi(admin, "article_note", await id("bai-mau-ten-pho"), "Nhờ em kiểm tra lại ngày của nguồn trước khi gửi duyệt nhé.");
await goi(btv, "article_note", await id("bai-mau-ten-pho"), "Dạ, em đang tìm lại bản gốc.");
const a = await moi(MAY); await a.vao(admin); await a.toi("media"); await a.doi("Kho ảnh");
const tep = [...new Set(Object.values(BIA)), "jwst-kinh-thien-van.jpg"].map(anhWeb);
await (await a.p.waitForSelector(".chon-file input")).uploadFile(...tep); await a.p.waitForFunction((n) => document.querySelectorAll(".kho-anh li").length === n, { timeout: 15000 }, tep.length);
const tenAnh = (await q("select name from storage.objects")).map((x) => x.name);
for (const [slug, f] of Object.entries(BIA)) { const url = `${m.url}/storage/v1/object/public/media/${tenAnh.find((n) => n.endsWith("-" + f.replace(/\.\w+$/, ".webp")) || n.includes("-" + f.replace(/\.\w+$/, ".")))}`; for (const c of ["work", "live"]) await q(`update articles set ${c} = jsonb_set(${c}, '{cover}', to_jsonb($1::text)) where slug = $2 and ${c} is not null`, url, slug); }
await q("update articles set work = work || '{\"cover\":\"\",\"cover_alt\":\"\"}' where slug = 'bai-mau-gap-ao'");
await a.p.reload(); await a.toi("phat-hanh"); await a.doi("Soạn bản cho từng kênh");
const chonBai = (u, v) => u.p.evaluate((x) => { const s = [...document.querySelectorAll("main select")].at(-1); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, x); s.dispatchEvent(new Event("change", { bubbles: true })); }, String(v));
await chonBai(a, await id("bai-mau-on-thi")); await a.bam("Dựng bản nháp ba kênh"); await a.doi("Đã dựng bản nháp cho ba kênh");

/* ---------- chụp ---------- */
const toi = async (u, muc, chu) => { await u.toi(muc); if (chu) await u.doi(chu); };
async function quanTri() {
  await a.p.evaluate(() => { document.querySelectorAll(".kenh").forEach((d, i) => { d.open = i === 0; }); }); await chup(a, "18-phat-hanh-da-kenh");
  await toi(a, "tong-quan", "Lượt xem 7 ngày"); await chup(a, "03-tong-quan");
  await toi(a, "kho", "Viết bài mới"); await chup(a, "04-kho-noi-dung");
  await toi(a, "bai/" + (await id("bai-mau-ten-pho")), "Dạ, em đang tìm lại"); await chup(a, "05-soan-bai");
  await a.bam("Xem trước"); await chup(a, "06-soan-bai-xem-truoc");
  await toi(a, "bai/" + (await id("bai-mau-troi-xanh")), "Duyệt & đăng"); await chup(a, "07-bai-cho-duyet");
  await toi(a, "bai/" + (await id("bai-mau-on-thi")), "Gỡ khỏi web"); await chup(a, "08-bai-da-dang");
  await toi(a, "hang-cho", "Kéo thẻ"); await chup(a, "09-hang-cho-bien-tap");
  await toi(a, "phe-duyet", "Chờ duyệt (1)"); await chup(a, "10-phe-duyet");
  await a.bam("Duyệt & đăng"); await chup(a, "11-hop-duyet-va-dang", { dai: false }); await a.bam("Hủy");
  await a.bam("Hẹn giờ"); await chup(a, "12-hop-hen-gio", { dai: false }); await a.bam("Hủy");
  await toi(a, "binh-luan", "Đang hiện trên web (1)"); await a.doi("Chuyển trường"); await chup(a, "24-binh-luan");
  await toi(a, "chuyen-muc", "Chuyên mục và tiểu mục"); await chup(a, "13-chuyen-muc-hashtag");
  await toi(a, "media", "Kho ảnh"); await a.p.waitForSelector(".kho-anh img"); await chup(a, "14-media");
  await toi(a, "thanh-vien", "Quyền của từng vai trò"); await chup(a, "16-thanh-vien-quyen");
  await toi(a, "seo", "Bài cần sửa SEO"); await chup(a, "17-seo");
  await toi(a, "analytics", "Lượt xem theo ngày"); await chup(a, "19-analytics");
  await toi(a, "cai-dat", "Bài đang lưu trữ (1)"); await chup(a, "20-luu-tru-cai-dat");
  await toi(a, "bai/" + (await id("bai-mau-gap-ao")), "Ảnh bìa"); await a.bam("Chọn trong kho"); await a.p.waitForSelector("dialog .kho-anh img"); await chup(a, "15-chon-anh-trong-kho", { dai: false });
}
async function vaiKhac() {
  const u = await moi(MAY); await u.p.goto(m.url); await u.doi("Đăng nhập"); await chup(u, "01-dang-nhap", { dai: false });
  const l = await (await fetch(m.url + "/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email: NGUOI.moi.email, password: MAT_KHAU }) })).json();
  const v = await moi(MAY); await v.p.goto(`${m.url}/#access_token=${l.access_token}&refresh_token=${l.refresh_token}&expires_in=3600&token_type=bearer&type=invite`); await v.doi("Đặt mật khẩu"); await chup(v, "02-dat-mat-khau-tu-thu-moi", { dai: false });
  for (const [n, ten] of [["btv", "21-vai-bien-tap-vien"], ["tt", "22-vai-truyen-thong"], ["moi", "23-chua-duoc-giao-vai-tro"]]) { const x = await moi(MAY); await x.vao(NGUOI[n]); await x.doi(n === "moi" ? "chưa được giao vai trò" : "Chào"); await chup(x, ten); }
}
async function dienThoai() {
  const u = await moi(DT), c = { k: DT, dai: false }; await u.p.goto(m.url); await u.doi("Đăng nhập"); await chup(u, "dt-1-dang-nhap", c); await u.vao(admin);
  await toi(u, "tong-quan", "Bài viết"); await chup(u, "dt-2-tong-quan", c); await u.bam("Mở menu"); await u.p.waitForSelector(".ben.mo"); await chup(u, "dt-3-menu", c);
  for (const [ten, muc, chu] of [["dt-4-kho", "kho", "Viết bài mới"], ["dt-5-soan-bai", "bai/" + (await id("bai-mau-xin-loi")), "Quy trình"], ["dt-6-hang-cho", "hang-cho", "Kéo thẻ"], ["dt-7-phat-hanh", "phat-hanh", "Việc cần làm"], ["dt-8-analytics", "analytics", "Lượt xem theo ngày"], ["dt-9-binh-luan", "binh-luan", "Chờ duyệt"]]) { await toi(u, muc, chu); await chup(u, ten, c); }
}
await Promise.all([quanTri(), vaiKhac(), dienThoai()]);
console.log(`Đã chụp ${dem} ảnh vào ${noi}`); await br.close(); await m.tat();

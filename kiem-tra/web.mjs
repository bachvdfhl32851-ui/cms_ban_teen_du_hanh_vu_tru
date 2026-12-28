// Thử web Bản Teen với bài từ CMS giả lập. Dựng web trước, trỏ vào địa chỉ giả:
//   VITE_SUPABASE_URL=https://supabase.thu.invalid VITE_SUPABASE_ANON_KEY=x npx vite build --outDir <thư mục>
// rồi chạy: WEB_DIST=<thư mục> node --test kiem-tra/web.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { khoiDong } from "./may-chu-gia.mjs";
import { taoCsdl, voiVai, NGUOI } from "./csdl.mjs";
import { moChrome } from "./chrome.mjs";

const dist = process.env.WEB_DIST, { admin } = NGUOI;
let m, br, cu;
const goi = (ham, ...p) => voiVai(m.db, admin.id, async (tx) => (await tx.query(`select public.${ham}(${p.map((_, i) => "$" + (i + 1)).join(",")}) kq`, p)).rows[0].kq);
async function dang(title, section, tag, them = {}, hen = null) {
  const slug = title.toLowerCase().replace(/ /g, "-"), id = await goi("article_create", title, slug, section);
  await goi("article_save", id, 2, slug, { title, section, tag, sapo: "Tóm tắt " + title, body: "Mở bài.\n\n## Mục lớn\n\n### Mục nhỏ\n\n- một\n- hai\n\n> Lời hay\n> — An\n\n![Chú thích](https://banteen.io.vn/img/qc/radar-8.jpg)\n\n@[Xem](https://youtu.be/dQw4w9WgXcQ)\n\n<b>không phải thẻ</b>", cover: "https://banteen.io.vn/img/qc/radar-7.jpg", cover_alt: "Mô tả bìa", author: "Người thử", ...them });
  await goi("article_move", id, "review"); await goi("article_move", id, "approval"); await goi("article_approve", id, hen);
  return { id, slug };
}
async function mo(may, duong, ngu) {
  const p = await (ngu || await br.createBrowserContext()).newPage(); p.setDefaultTimeout(9000); p.loi = [];
  p.on("pageerror", (e) => p.loi.push(e.message));
  await p.goto(may.url + duong, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => document.getElementById("root")?.children.length > 0);
  return p;
}
const coChu = (p, s) => p.evaluate((x) => document.body.textContent.includes(x), s);
const viTri = (p, slug) => p.evaluate((s) => { const l = [...document.querySelectorAll('#root main a[href*="bai="]')].map((a) => new URL(a.href).searchParams.get("bai")); return l.indexOf(s); }, slug);

before(async () => {
  [m, br] = await Promise.all([khoiDong({ dist }), moChrome()]);
  cu = (await m.db.query("select key, title from view_keys where key not like 'trang:%'")).rows;
  await dang("bai radar", "radar", "Giáo dục"); await dang("bai giao thong", "radar", "Giao thông"); await dang("bai the thao", "radar", "Thể thao"); await dang("bai khoa hoc", "kham-pha", "Khoa học"); await dang("bai lich su", "kham-pha", "Lịch sử"); await dang("bai dia ly", "kham-pha", "Địa lý"); await dang("bai van hoa", "kham-pha", "Văn hóa");
  for (const [t, g] of [["bai ban than", "Bản thân"], ["bai gia dinh", "Gia đình & Xã hội"], ["bai mang", "Mạng & Nghề nghiệp"]]) await dang(t, "la-ban", g);
  await dang("bai meo", "song", "Mẹo vặt"); await dang("bai kheo tay", "song", "Khéo tay hay làm");
  await dang("bai hen gio", "radar", "Giáo dục", {}, new Date(Date.now() + 864e5).toISOString());
  const g = await dang("bai ghim", "radar", "Giới trẻ"); await goi("article_pin", g.id, true); await dang("bai moi nhat", "radar", "Văn hóa");
  await dang("bai day du", "la-ban", "Bản thân", { tags: ["Kỹ năng", "Sách"], related: ["bai-meo", "ket-ban-o-truong-moi"], seo_title: "Tiêu đề cho Google", meta: "Mô tả cho Google", refs: [{ name: "Báo A", url: "https://a.vn/x", status: "recheck" }] });
});
after(async () => { await br?.close(); await m?.tat(); });

test("bài hiện đúng trang chuyên mục, bài hẹn giờ thì không", async () => {
  const [r, k, l, s] = await Promise.all(["radar", "kham-pha", "la-ban", "song-giai-tri"].map((x) => mo(m, "/pages/" + x)));
  for (const x of ["bai radar", "bai giao thong", "bai the thao"]) assert.ok(await coChu(r, x), x); assert.ok(!(await coChu(r, "bai hen gio")));
  for (const x of ["bai ban than", "bai gia dinh", "bai mang"]) assert.ok(await coChu(l, x), x);
  for (const x of ["bai meo", "bai kheo tay"]) assert.ok(await coChu(s, x), x);
  assert.ok(await coChu(k, "bai khoa hoc"));
  for (const [tab, ds] of [["Lịch sử", ["bai lich su", "bai dia ly"]], ["Văn hóa", ["bai van hoa"]]]) { await k.evaluate((t) => [...document.querySelectorAll('#root main button[aria-pressed]')].find((b) => b.textContent.includes(t)).click(), tab); await k.waitForFunction((x) => document.body.textContent.includes(x), {}, ds[0]); for (const x of ds) assert.ok(await coChu(k, x), x); }
  const g = await viTri(r, "bai-ghim"), n = await viTri(r, "bai-moi-nhat"), c = await viTri(r, "bai-radar"); assert.ok(g >= 0 && g < n && n < c, `thứ tự ghim ${g}, mới ${n}, cũ ${c}`);
  assert.deepEqual([r, k, l, s].flatMap((p) => p.loi), []);
});

test("trang chủ có bài CMS", async () => { const p = await mo(m, "/"); await p.waitForFunction(() => document.body.textContent.includes("bai ghim")); assert.ok(!(await coChu(p, "bai hen gio"))); assert.deepEqual(p.loi, []); });

test("trang bài: đủ các khối, nguồn, hashtag, bài liên quan, SEO; chữ không bị hiểu thành thẻ HTML", async () => {
  const p = await mo(m, "/pages/bai-viet?bai=bai-day-du"); await p.waitForSelector(".news-cms");
  const x = await p.evaluate(() => { const b = document.querySelector(".news-body"), c = document.querySelector(".news-cms"); return { t: document.title, d: document.querySelector('meta[name=description]').content, h2: b.querySelector("h2").innerText, h3: b.querySelector("h3").innerText, li: b.querySelectorAll("li").length, q: b.querySelector("cite").innerText, img: b.querySelector("img").alt, yt: b.querySelector("iframe").src, the: b.querySelector("b"), chu: b.textContent.includes("<b>không phải thẻ</b>"), alt: document.querySelector(".news-cover img").alt, nguon: c.querySelector("a").href, tag: [...document.querySelectorAll(".cb-the span")].map((s) => s.innerText), lq: [...document.querySelectorAll(".cb-khac a")].map((a) => a.innerText.trim()), khung: document.querySelectorAll(".cuoi-bai").length }; });
  assert.deepEqual(x, { t: "Tiêu đề cho Google", d: "Mô tả cho Google", h2: "Mục lớn", h3: "Mục nhỏ", li: 2, q: "An", img: "Chú thích", yt: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", the: null, chu: true, alt: "Mô tả bìa", nguon: "https://a.vn/x", tag: ["#Kỹ năng", "#Sách"], lq: ["bai meo", cu.find((c) => c.key === "ket-ban-o-truong-moi").title, x.lq[2]], khung: 1 }); assert.ok(x.lq[2] && !x.lq.slice(0, 2).includes(x.lq[2]));
  const h = await mo(m, "/pages/bai-viet?bai=bai-hen-gio"); assert.ok(await coChu(h, "Không tìm thấy bài này")); assert.equal(await h.$(".cuoi-bai"), null); assert.deepEqual([...p.loi, ...h.loi], []);
});

test("tìm kiếm ra bài CMS và bài Sóng giải trí", async () => {
  const p = await mo(m, "/pages/radar"); await p.waitForSelector(".search-btn"); await p.evaluate(() => document.querySelector(".search-btn").click());
  for (const [q, ra] of [["bai kheo", "bai kheo tay"], ["pomodoro", "omodoro"], ["bai dia ly", "bai dia ly"]]) { await p.$eval(".search-box input", (i, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, v); i.dispatchEvent(new Event("input", { bubbles: true })); }, q); await p.waitForFunction((x) => [...document.querySelectorAll(".search-box li")].some((l) => l.textContent.toLowerCase().includes(x)), {}, ra).catch(async () => { throw Error(`tìm “${q}” ra: ${await p.$eval(".search-box", (e) => e.innerText)}`); }); }
});

test("76 bài cũ còn nguyên, mở đúng bài", async () => {
  assert.equal(cu.length, 76); const ds = [...cu], sai = [], ngu = await br.createBrowserContext();
  await Promise.all(Array.from({ length: 6 }, async () => { const p = await ngu.newPage(); while (ds.length) { const b = ds.shift(); await p.goto(`${m.url}/pages/bai-viet?bai=${b.key}`, { waitUntil: "domcontentloaded" }); await p.waitForSelector("h1"); const t = await p.$eval(".news-in h1", (h) => h.innerText); if (t.replace(/\s+/g, " ").trim() !== b.title.replace(/\s+/g, " ").trim()) sai.push([b.key, t]); } }));
  assert.deepEqual(sai, []);
});

test("bình luận: gửi từ web, duyệt rồi mới hiện; chữ không bị hiểu thành thẻ HTML", async () => {
  for (const bai of ["bai-day-du", "ket-ban-o-truong-moi"]) {
    const p = await mo(m, "/pages/bai-viet?bai=" + bai); await p.waitForSelector(".cuoi-bai form"); await p.type(".cuoi-bai [name=ten]", "Mây"); await p.type(".cuoi-bai [name=noiDung]", "<b>hay</b> " + bai); await p.click(".cuoi-bai form button"); await p.waitForFunction(() => document.querySelector(".cuoi-bai [role=status]").innerText.includes("Đã gửi"));
    await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForSelector(".cuoi-bai form"); await new Promise((r) => setTimeout(r, 300)); assert.equal(await p.$(".cb-bl"), null);
    const [{ id }] = (await m.db.query("select id from binh_luan where bai = $1", [bai])).rows; await goi("comment_set", id, "hien");
    await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForSelector(".cb-bl"); assert.equal(await p.$eval(".cb-bl", (x) => x.textContent), "Mây<b>hay</b> " + bai); assert.deepEqual(p.loi, []);
  }
});

test("đếm lượt xem: đúng trang, đúng nguồn, không gửi gì khác", async () => {
  await m.db.query("delete from page_views"); const ngu = await br.createBrowserContext();
  await mo(m, "/pages/bai-viet?bai=bai-day-du&utm_source=facebook", ngu); await mo(m, "/pages/la-ban", ngu); await mo(m, "/", ngu); await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual((await m.db.query("select key, source, n from page_views order by key")).rows, [{ key: "bai-day-du", source: "social", n: 1 }, { key: "trang:la-ban", source: "direct", n: 1 }, { key: "trang:trang-chu", source: "direct", n: 1 }]);
});

test("chuyển trang trong một phút không hỏi lại CMS; CMS hỏng thì web vẫn chạy", async () => {
  const ngu = await br.createBrowserContext(), doc = () => m.dieuKhien.yeuCau.filter((x) => x === "GET /rest/v1/posts").length, p = await mo(m, "/pages/radar", ngu); const n = doc();
  await p.goto(m.url + "/pages/la-ban", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => document.body.textContent.includes("bai ban than")); assert.equal(doc(), n);
  m.dieuKhien.hong = true;
  try {
    const q = await mo(m, "/pages/radar"); assert.ok(await coChu(q, cu[0].title)); assert.deepEqual(q.loi, []);
    await p.evaluate(() => { const k = "ban-teen-cms", x = JSON.parse(sessionStorage.getItem(k)); x.luc = 0; sessionStorage.setItem(k, JSON.stringify(x)); }); await p.goto(m.url + "/pages/radar", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => document.body.textContent.includes("bai ghim"));
  } finally { m.dieuKhien.hong = false; }
});

test("web mới chạy được cả khi file SQL nâng cấp chưa được chạy", async () => {
  const db = await taoCsdl(); await db.query("insert into posts (slug, section, tag, title, sapo, cover, body, published) values ('kieu-cu','radar','Giáo dục','bai kieu cu','s','https://a.b/1.jpg','## Mục\n\nchữ',true)");
  const m2 = await khoiDong({ dist, db });
  try { const p = await mo(m2, "/pages/bai-viet?bai=kieu-cu"); await p.waitForFunction(() => document.querySelector(".news-in h1")?.innerText === "bai kieu cu"); assert.equal(await p.$eval(".news-body h2", (h) => h.innerText), "Mục"); assert.deepEqual(p.loi, []); } finally { await m2.tat(); }
});

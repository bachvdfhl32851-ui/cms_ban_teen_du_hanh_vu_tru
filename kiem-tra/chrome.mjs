// Mở Chrome có sẵn trong máy để thử giao diện.
import puppeteer from "puppeteer-core";
import { existsSync } from "node:fs";
import { MAT_KHAU } from "./may-chu-gia.mjs";
const CHROME = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((f) => f && existsSync(f));
/* coMang: cho tải phông chữ và ảnh ngoài; khi thử tự động thì chặn để chạy nhanh và không phụ thuộc mạng */
export const moChrome = (coMang) => puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--force-prefers-reduced-motion", "--lang=vi", ...(coMang ? [] : ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"])] });

/* Một người dùng = một cửa sổ riêng, có vài hàm bấm theo chữ hiện trên màn hình */
export async function nguoiDung(br, url, { rong = 1440, cao = 900 } = {}) {
  const p = await (await br.createBrowserContext()).newPage();
  await p.setViewport({ width: rong, height: cao });
  p.setDefaultTimeout(8000);
  const loi = []; p.on("pageerror", (e) => loi.push(e.message)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && loi.push(m.text()));
  const doi = (chu) => p.waitForFunction((c) => document.body.innerText.includes(c), {}, chu).catch(async () => { throw Error(`không thấy chữ “${chu}”. Màn hình đang có:\n${(await u.chu()).slice(0, 700)}`); });
  const tim = async (vai, chu, trong = "body") => {
    const h = await p.waitForFunction((v, c, t) => { const hop = document.querySelector("dialog[open]") || document.querySelector(t); return [...(hop?.querySelectorAll(v) || [])].find((x) => !x.disabled && x.offsetParent !== null && ((x.innerText || "").trim() === c || x.getAttribute("aria-label") === c || (x.innerText || "").trim().startsWith(c + "\n"))); }, {}, vai, chu, trong).catch(() => { throw Error(`không thấy nút “${chu}”`); });
    return h.asElement();
  };
  const u = {
    p, loi, doi,
    /* đóng thông báo cũ trước khi bấm, để không đọc nhầm kết quả của thao tác trước */
    bam: async (chu, trong) => { await p.evaluate(() => document.querySelector(".toast button")?.click()); await p.waitForFunction(() => !document.querySelector(".toast")); const h = await tim("button,a,label,summary", chu, trong); await h.evaluate((x) => x.scrollIntoView({ block: "center" })); await h.click(); },
    /* ô nhập theo tên hiện phía trên */
    o: async (ten) => { const h = await p.waitForFunction((t) => { const hop = document.querySelector("dialog[open]") || document.body; const l = [...hop.querySelectorAll("label.o")].find((x) => { const s = x.querySelector(".ten"); return s && (s.firstChild?.textContent || "").trim() === t; }); return l?.querySelector("input,textarea,select") || [...hop.querySelectorAll("input,textarea,select")].find((x) => x.getAttribute("aria-label") === t || x.labels?.[0]?.textContent === t); }, {}, ten).catch(() => { throw Error(`không thấy ô “${ten}”`); }); return h.asElement(); },
    go: async (ten, chu) => { const h = await u.o(ten); await h.evaluate((x, v) => { const nguon = Object.getPrototypeOf(x); Object.getOwnPropertyDescriptor(nguon, "value").set.call(x, v); x.dispatchEvent(new Event(x.tagName === "SELECT" ? "change" : "input", { bubbles: true })); }, chu); },
    vao: async (n) => { await p.goto(url, { waitUntil: "domcontentloaded" }); await u.go("Email", n.email); await u.go("Mật khẩu", MAT_KHAU); await u.bam("Đăng nhập", "form"); await p.waitForSelector("#noi-dung,.cua .the"); },
    toi: async (muc) => { await p.evaluate((m) => { location.hash = "#/" + m; }, muc); await new Promise((r) => setTimeout(r, 60)); },
    chu: () => p.evaluate(() => document.body.innerText),
    id: () => p.evaluate(() => Number(location.hash.split("/")[2])),
  };
  return u;
}

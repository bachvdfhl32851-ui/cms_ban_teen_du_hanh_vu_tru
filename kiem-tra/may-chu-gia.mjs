// Máy chủ giả lập Supabase, chạy hoàn toàn trong máy, dữ liệu mất khi tắt. Phục vụ luôn bản dựng của CMS hoặc web.
// Chạy tay: npm run thu-may  → mở http://127.0.0.1:5199
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { taoCsdl, nangCap, voiVai, NGUOI } from "./csdl.mjs";

export const MAT_KHAU = "chi-dung-de-thu-tren-may"; // chỉ có tác dụng với máy chủ giả lập này
export const DIA_CHI_GIA = "https://supabase.thu.invalid"; // bản dựng thử trỏ vào đây, máy chủ đổi thành địa chỉ của chính nó
const LOAI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const ten = (s) => { if (!/^[a-z_]+$/.test(s)) throw Error("tên lạ: " + s); return `"${s}"`; };

export async function khoiDong({ dist, port = 0, db } = {}) {
  if (!db) {
    db = await taoCsdl(); await nangCap(db);
    await db.query("insert into auth.users values ($1,$2),($3,$4)", [NGUOI.tt.id, NGUOI.tt.email, NGUOI.moi.id, NGUOI.moi.email]);
    await db.query("update members set role = 'btv', name = 'Minh Anh' where user_id = $1", [NGUOI.btv.id]);
    await db.query("update members set role = 'tt', name = 'Thu Hà' where user_id = $1", [NGUOI.tt.id]);
    await db.query("update members set name = 'Quốc Bảo' where user_id = $1", [NGUOI.admin.id]);
  }
  const anh = new Map(), dieuKhien = { hetPhien: false, hong: false, tre: 0, yeuCau: [] };
  let goc = "";
  const phien = (u) => ({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated" })}.gia`, refresh_token: "r-" + u.id, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: u.id, email: u.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" } });

  const may = createServer(async (req, res) => {
    const url = new URL(req.url, goc), p = url.pathname, khuc = [];
    for await (const c of req) khuc.push(c);
    const than = Buffer.concat(khuc), json = () => (than.length ? JSON.parse(than) : {});
    const tra = (ma, x, loai = "application/json") => { res.writeHead(ma, { "content-type": loai, "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }); res.end(x === undefined ? undefined : typeof x === "string" || Buffer.isBuffer(x) ? x : JSON.stringify(x)); };
    if (req.method === "OPTIONS") return tra(204);
    const uid = (() => { try { return JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch { return null; } })();
    try {
      if (/^\/(auth|rest|storage)\/v1\//.test(p)) {
        dieuKhien.yeuCau.push(req.method + " " + p);
        if (dieuKhien.hong) return tra(503, { message: "giả lập hỏng" });
        if (dieuKhien.tre) await new Promise((r) => setTimeout(r, dieuKhien.tre));
      }
      if (p === "/auth/v1/token") {
        const x = json();
        const u = url.searchParams.get("grant_type") === "password" ? x.password === MAT_KHAU && Object.values(NGUOI).find((n) => n.email === x.email) : !dieuKhien.hetPhien && Object.values(NGUOI).find((n) => "r-" + n.id === x.refresh_token);
        return u ? tra(200, phien(u)) : tra(400, { code: "invalid_credentials", msg: x.password ? "Invalid login credentials" : "Invalid Refresh Token" });
      }
      if (p === "/auth/v1/user") return uid ? tra(200, phien(Object.values(NGUOI).find((n) => n.id === uid)).user) : tra(401, { msg: "no" });
      if (p === "/auth/v1/logout") return tra(204);

      if (p.startsWith("/rest/v1/rpc/")) {
        const ham = p.slice(13), x = json(), k = Object.keys(x);
        const [r] = (await db.query("select prorettype = 'void'::regtype as trong from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [ham])).rows;
        if (!r) return tra(404, { code: "PGRST202", message: `Could not find the function public.${ham}` });
        const goi = `public.${ten(ham)}(${k.map((n, i) => `${ten(n)} => $${i + 1}`).join(", ")})`;
        const kq = await voiVai(db, uid, async (tx) => (await tx.query(r.trong ? `select ${goi}` : `select to_json(${goi})::text kq`, Object.values(x))).rows[0].kq);
        return r.trong ? tra(204) : tra(200, kq ?? "null");
      }
      if (p.startsWith("/rest/v1/")) {
        const bang = "public." + ten(p.slice(9)), q = url.searchParams, dk = [], gt = [];
        for (const [k, v] of q) if (!["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) { if (!v.startsWith("eq.")) throw Error("bộ lọc chưa hỗ trợ: " + v); gt.push(v.slice(3)); dk.push(`${ten(k)} = $${gt.length}`); }
        const loc = dk.length ? " where " + dk.join(" and ") : "";
        const cot = !q.get("select") || q.get("select") === "*" ? "*" : q.get("select").split(",").map(ten).join(",");
        const doc = (cau) => voiVai(db, uid, async (tx) => (await tx.query(cau, gt)).rows);
        if (req.method === "GET") {
          const xep = q.get("order") ? " order by " + q.get("order").split(",").map((o) => { const [c, h] = o.split("."); return ten(c) + (h === "desc" ? " desc" : ""); }).join(",") : "";
          return tra(200, (await doc(`select coalesce(json_agg(t), '[]')::text kq from (select ${cot} from ${bang}${loc}${xep} limit ${+q.get("limit") || 1000} offset ${+q.get("offset") || 0}) t`))[0].kq);
        }
        if (req.method === "DELETE") { await doc(`delete from ${bang}${loc}`); return tra(204); }
        const x = json(), ds = Array.isArray(x) ? x : [x], c = Object.keys(ds[0]);
        const o = (v) => { gt.push(v); return "$" + gt.length; };
        if (req.method === "PATCH") {
          if (p.endsWith("/settings")) x.value = JSON.stringify(x.value);
          const dat = c.map((k) => `${ten(k)} = ${o(x[k])}`).join(","); await doc(`update ${bang} set ${dat}${loc}`); return tra(200, []);
        }
        const gop = /merge-duplicates/.test(req.headers.prefer || "") ? ` on conflict (article_id, channel) do update set ${c.map((k) => `${ten(k)} = excluded.${ten(k)}`).join(",")}` : "";
        await doc(`insert into ${bang} (${c.map(ten).join(",")}) values ${ds.map((d) => `(${c.map((k) => o(d[k])).join(",")})`).join(",")}${gop}`);
        return tra(201);
      }
      if (p === "/storage/v1/object/list/media") return tra(200, (await voiVai(db, uid, async (tx) => (await tx.query("select id::text, name, created_at from storage.objects where bucket_id = 'media' order by id desc")).rows)).map((r) => ({ ...r, metadata: { size: anh.get(r.name)?.buf.length } })));
      if (p.startsWith("/storage/v1/object/public/media/")) { const a = anh.get(decodeURIComponent(p.slice(32))); return a ? tra(200, a.buf, a.loai) : tra(404, {}); }
      if (p === "/storage/v1/object/media" && req.method === "DELETE") { const { prefixes } = json(); await voiVai(db, uid, (tx) => tx.query("delete from storage.objects where name = any($1)", [prefixes])); prefixes.forEach((n) => anh.delete(n)); return tra(200, []); }
      if (p.startsWith("/storage/v1/object/media/")) {
        const n = decodeURIComponent(p.slice(25)), f = [...(await new Response(than, { headers: { "content-type": req.headers["content-type"] } }).formData()).values()].find((v) => typeof v === "object");
        await voiVai(db, uid, (tx) => tx.query("insert into storage.objects (bucket_id, name) values ('media', $1)", [n]));
        anh.set(n, { buf: Buffer.from(await f.arrayBuffer()), loai: f.type }); return tra(200, { Key: "media/" + n, path: n });
      }
      if (!dist) return tra(404, "không có trang", "text/plain");
      // file tĩnh; giống Cloudflare: thiếu đuôi thì tìm .html
      const f = join(dist, decodeURIComponent(p === "/" ? "/index.html" : p));
      if (!resolve(f).startsWith(resolve(dist))) return tra(403, "không", "text/plain");
      let buf, duoi = extname(f);
      try { buf = await readFile(duoi ? f : f + ".html"); } catch { return tra(404, "không có " + p, "text/plain"); }
      if (duoi === ".js") buf = Buffer.from(buf.toString().replaceAll(DIA_CHI_GIA, goc));
      return tra(200, buf, LOAI[duoi || ".html"] || "application/octet-stream");
    } catch (e) {
      if (!e.code) console.error("[máy chủ giả]", req.method, req.url, e.message);
      return tra(e.code === "42501" ? 403 : e.code === "PT409" ? 409 : 400, { code: e.code, message: e.message, details: null, hint: null });
    }
  });
  await new Promise((r, loi) => { may.once("error", loi); may.listen(port, "127.0.0.1", r); });
  goc = `http://127.0.0.1:${may.address().port}`;
  return { url: goc, db, dieuKhien, tat: async () => { may.closeAllConnections(); may.close(); await db.close(); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mo = (url) => process.argv.includes("--mo") && process.platform === "win32" && spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
  try {
    const m = await khoiDong({ dist: fileURLToPath(new URL("../dist-thu", import.meta.url)), port: 5199 });
    const { gieo } = await import("./du-lieu-mau.mjs"); await gieo(m.db);
    console.log(`
  CMS BẢN TEEN - BẢN CHẠY THỬ TRÊN MÁY
  Địa chỉ:   ${m.url}
  Mật khẩu:  ${MAT_KHAU}   (dùng chung cho mọi tài khoản thử)

    ${NGUOI.admin.email.padEnd(24)} Quản trị viên
    ${NGUOI.btv.email.padEnd(24)} Biên tập viên
    ${NGUOI.tt.email.padEnd(24)} Truyền thông
    ${NGUOI.moi.email.padEnd(24)} chưa được giao vai trò

  Đây là dữ liệu mẫu, không đụng tới web và Supabase thật.
  Giữ cửa sổ này mở khi đang thử. Đóng cửa sổ là tắt, mọi thay đổi sẽ mất.
`);
    mo(m.url);
  } catch (e) {
    if (e.code !== "EADDRINUSE") throw e;
    console.log("\n  CMS thử đang chạy sẵn ở một cửa sổ khác: http://127.0.0.1:5199\n"); mo("http://127.0.0.1:5199"); process.exit(0);
  }
}

/* Nói chuyện với Supabase. Quyền được kiểm tra ở cơ sở dữ liệu (supabase/nang-cap.sql), không phải ở đây. */
import { createClient } from "@supabase/supabase-js";
import { slugify } from "./tien-ich.js";

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const link = new URLSearchParams(location.hash.slice(1));
/* Phải đọc trước khi tạo kết nối, vì supabase-js xóa phần này khỏi địa chỉ */
export const tuThuMoi = ["invite", "recovery"].includes(link.get("type"));
export const linkLoi = link.has("error");
if (linkLoi) history.replaceState(null, "", location.pathname);

export const sb = URL_ && KEY ? createClient(URL_, KEY, { auth: { storageKey: "cms-ban-teen" } }) : null;

const DICH = [
  [/invalid login credentials/i, "Email hoặc mật khẩu chưa đúng."], [/failed to fetch|networkerror|load failed/i, "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại."],
  [/jwt|refresh token|session/i, "Phiên đăng nhập đã hết. Hãy đăng nhập lại, phần đang viết vẫn được giữ trên máy này."],
  [/mime type|exceeded the maximum/i, "Ảnh không hợp lệ hoặc quá 5 MB."], [/should be different/i, "Mật khẩu mới phải khác mật khẩu cũ."],
  [/row-level security|permission denied/i, "Vai trò của bạn không có quyền làm việc này."], [/duplicate key/i, "Mục này đã có rồi."],
  [/could not find the (function|table)|does not exist/i, "Cơ sở dữ liệu chưa được nâng cấp. Hãy chạy nang-cap.sql rồi binh-luan.sql trong thư mục supabase."],
];
export const loi = (e) => { const m = e?.message || String(e); return DICH.find(([r]) => r.test(m))?.[1] || m; };
export const ok = ({ data, error }) => { if (error) throw error; return data; };
export const goi = async (ham, thamSo) => ok(await sb.rpc(ham, thamSo));

/* Supabase trả tối đa 1.000 dòng mỗi lần */
export async function tatCa(bang, cot = "*", xep = "id") {
  const ra = [];
  for (let i = 0; ; i += 1000) {
    const r = ok(await sb.from(bang).select(cot).order(xep).range(i, i + 999));
    ra.push(...r);
    if (r.length < 1000) return ra;
  }
}

export async function taiDuLieu() {
  const [members, perms, articles, posts, hashtags, kenh, lich, settings, binhLuan] = await Promise.all([
    tatCa("members", "*", "created_at"), ok(await sb.from("role_perms").select("*")), tatCa("articles"),
    tatCa("posts", "id,published,publish_at,updated_at,pinned"), tatCa("hashtags", "name", "name"),
    tatCa("channel_posts", "*", "article_id"), tatCa("channel_schedule", "*", "id"), ok(await sb.from("settings").select("*")),
    tatCa("binh_luan"),   // người không có quyền duyệt nhận danh sách trống
  ]);
  return { members, perms, articles, posts, hashtags: hashtags.map((h) => h.name), kenh, lich, binhLuan, thangCu: Number(settings.find((s) => s.key === "stale_months")?.value) || 12 };
}

/* Thu ảnh về tối đa 1600px và đổi sang WebP để web nhẹ. Ảnh động GIF giữ nguyên. */
async function thuNho(file) {
  if (file.type === "image/gif") return file;
  const bm = await createImageBitmap(file).catch(() => { throw new Error("Không đọc được ảnh này. Hãy dùng ảnh JPG, PNG hoặc WebP."); });
  const k = Math.min(1, 1600 / Math.max(bm.width, bm.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(bm.width * k), height: Math.round(bm.height * k) });
  c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
  const webp = await new Promise((r) => c.toBlob(r, "image/webp", 0.82));
  return webp?.type === "image/webp" && (k < 1 || webp.size < file.size) ? webp : file;
}
const kho = () => sb.storage.from("media");
export const urlAnh = (ten) => kho().getPublicUrl(ten).data.publicUrl;
export async function taiAnh(file) {
  if (!file.type.startsWith("image/")) throw new Error("Chỉ tải được file ảnh.");
  const anh = await thuNho(file), duoi = { "image/webp": "webp", "image/png": "png", "image/gif": "gif" }[anh.type] || "jpg";
  const ten = `${Date.now()}-${slugify(file.name.replace(/\.\w+$/, "")).slice(0, 40) || "anh"}.${duoi}`;
  ok(await kho().upload(ten, anh, { contentType: anh.type, cacheControl: "31536000" }));
  return urlAnh(ten);
}
export const dsAnh = async () => ok(await kho().list("", { limit: 1000, sortBy: { column: "created_at", order: "desc" } })).filter((x) => x.id);
export const xoaAnh = async (ten) => ok(await kho().remove([ten]));

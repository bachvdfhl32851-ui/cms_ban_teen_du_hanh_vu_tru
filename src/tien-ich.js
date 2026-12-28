const haiSo = (n) => String(n).padStart(2, "0");
const d = (t) => new Date(t);
export const ngay = (t) => (t ? `${haiSo(d(t).getDate())}/${haiSo(d(t).getMonth() + 1)}/${d(t).getFullYear()}` : "—");
export const gio = (t) => `${haiSo(d(t).getHours())}:${haiSo(d(t).getMinutes())}`;
export const ngayGio = (t) => (t ? `${gio(t)} ${ngay(t)}` : "—");
export const ymd = (t) => `${d(t).getFullYear()}-${haiSo(d(t).getMonth() + 1)}-${haiSo(d(t).getDate())}`;
export const oNhap = (t) => `${ymd(t)}T${gio(t)}`;           // giá trị cho <input type="datetime-local">
export const gioToi = () => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 2); return x; };
export const so = (n) => Number(n || 0).toLocaleString("vi-VN");
export const boDau = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
export const slugify = (s) => boDau(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const demTu = (s) => (String(s || "").match(/\S+/g) || []).length;
export const laUrl = (s) => /^https?:\/\/\S+$/i.test(s || "");
export const cat = (s, n) => {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const i = s.lastIndexOf(" ", n - 1);
  return s.slice(0, i > n * 0.6 ? i : n - 1).replace(/[\s,;:.–-]+$/, "") + "…";
};
export function taiVe(ten, noiDung, loai) {
  const url = URL.createObjectURL(new Blob([noiDung], { type: loai }));
  const a = Object.assign(document.createElement("a"), { href: url, download: ten });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

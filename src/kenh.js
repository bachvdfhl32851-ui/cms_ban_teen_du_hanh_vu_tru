/* Dựng bản nháp cho từng kênh theo mẫu cố định, tạo link UTM và tệp nhắc lịch .ics. */
import { linkBai, KENH } from "./hang.js";
import { boDau, cat } from "./tien-ich.js";

export const giaTriUtm = (s) => boDau(s).replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
export function utm(slug, nguon, loai = "social", dot = "") {
  const u = new URL(linkBai(slug));
  Object.entries({ utm_source: nguon, utm_medium: loai, utm_campaign: dot || slug }).forEach(([k, v]) => u.searchParams.set(k, giaTriUtm(v)));
  return u.toString();
}
const hashtag = (t) => "#" + boDau(t).split(/[^a-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");

export function dungKenh(f, slug) {
  const the = f.tags.slice(0, 3).map(hashtag).join(" ");
  const cau = (f.sapo.match(/[^.!?…]+[.!?…]*/g) || []).map((x) => x.trim()).filter((x) => x.length > 3);
  const y = (cau.length ? cau : [f.title]).slice(0, 3);
  return {
    fb: [f.title, cat(f.sapo, 220), the, `Đọc cả bài: ${utm(slug, "facebook")}`].filter(Boolean).join("\n\n"),
    zalo: [f.title, cat(y[0], 160), `Xem bài: ${utm(slug, "zalo")}`].join("\n"),
    tiktok: [
      "KỊCH BẢN VIDEO 30–60 GIÂY", `Mở đầu (5 giây): ${f.title}`,
      `Ý chính (40 giây):\n${y.map((x, i) => `${i + 1}. ${cat(x, 140)}`).join("\n")}`,
      "Kết (10 giây): Đọc cả bài trên Bản Teen, link ở phần giới thiệu.", the && `Hashtag: ${the}`, `Link: ${utm(slug, "tiktok")}`,
    ].filter(Boolean).join("\n\n"),
  };
}

/* Chuẩn RFC 5545: giờ UTC, mỗi dòng tối đa 75 byte, nhắc trước 15 phút */
export function ics(lich) {
  const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const thoat = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const enc = new TextEncoder();
  const gap = (dong) => {
    let ra = "", hang = "", byte = 0;
    for (const c of dong) { const b = enc.encode(c).length; if (byte + b > 73) { ra += hang + "\r\n "; hang = ""; byte = 1; } hang += c; byte += b; }
    return ra + hang;
  };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ban Teen//CMS//VI", "CALSCALE:GREGORIAN",
    ...lich.flatMap((l) => ["BEGIN:VEVENT", `UID:lich-${l.id}@banteen.io.vn`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(l.at)}`, `DTEND:${utc(+new Date(l.at) + 9e5)}`,
      `SUMMARY:${thoat(`Đăng ${KENH[l.channel]}: ${l.title}`)}`, `DESCRIPTION:${thoat([l.note, linkBai(l.slug)].filter(Boolean).join("\n"))}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${thoat(`Sắp tới giờ đăng ${KENH[l.channel]}`)}`, "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT"]),
    "END:VCALENDAR"].map(gap).join("\r\n") + "\r\n";
}

import { useState } from "react";
import { loi, tatCa } from "../api.js";
import { loiSeo, SEO_LOI } from "../diem.js";
import { linkBai, MUC, tenMuc, WEB } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { taiVe, ymd } from "../tien-ich.js";
import { bao, Bang, LinkNut, NhanPub, Nut, O, The, Trong } from "../ui.jsx";

const TRANG = ["", ...Object.values(MUC).map((m) => m.trang), "pages/ong-ngam", "pages/trai-nghiem"];

export default function Seo() {
  const { bai } = useCms(), [loc, setLoc] = useState("");
  const xau = bai.filter((a) => a.tt !== "archived").map((a) => [a, loiSeo(a.f)]).filter(([, l]) => l.length);
  const hien = xau.filter(([, l]) => !loc || l.includes(loc)), dang = bai.filter((a) => a.tt === "published");
  const sitemap = async () => {
    try {
      const cu = (await tatCa("view_keys", "key", "key")).map((x) => x.key).filter((k) => !k.startsWith("trang:"));   // bài nằm trong mã web
      const url = [...TRANG.map((t) => [`${WEB}/${t}`]), ...cu.map((s) => [linkBai(s)]), ...dang.map((a) => [linkBai(a.slug), ymd(Math.max(new Date(a.dangLuc), new Date(a.suaLuc || 0)))])];
      taiVe("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${url.map(([u, d]) => `  <url><loc>${u.replace(/&/g, "&amp;")}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`, "application/xml");
      bao(`Đã tạo sitemap.xml với ${url.length} địa chỉ.`);
    } catch (e) { bao(loi(e), true); }
  };
  return (
    <>
      <The ic="chuy" ten={`Bài cần sửa SEO (${xau.length})`}>
        {xau.length > 0 && <div className="hang loc"><O ten="Loại lỗi"><select value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">Tất cả</option>{Object.entries(SEO_LOI).map(([k, t]) => { const n = xau.filter(([, l]) => l.includes(k)).length; return n > 0 && <option key={k} value={k}>{t} ({n})</option>; })}</select></O></div>}
        {hien.length ? <Bang cot={["Bài", "Trên web", "Cần sửa", ""]}>{hien.map(([a, l]) => <tr key={a.id}><td className="rong"><a href={"#/bai/" + a.id}><b>{a.f.title}</b></a><small>{tenMuc(a.f)}</small></td><td><NhanPub tt={a.tt} /></td><td><span className="cac-nhan">{l.map((k) => <span key={k} className="nhan vang">{SEO_LOI[k]}</span>)}</span></td><td className="nuts"><LinkNut nho ic="sua" href={"#/bai/" + a.id}>Sửa</LinkNut></td></tr>)}</Bang>
          : <Trong><p>{bai.length ? "Không có bài nào mắc lỗi này." : "Chưa có bài nào trong CMS."}</p></Trong>}
      </The>
      <The ic="link" ten="Sitemap">
        <p>Danh sách địa chỉ để Google tìm thấy bài: {TRANG.length} trang chính, các bài có sẵn trong web và {dang.length} bài đang công khai từ CMS.</p>
        <div className="hang"><Nut kieu="chinh" ic="tai" onClick={sitemap}>Tải sitemap.xml</Nut></div>
        <p className="mo">Đặt file này vào thư mục public của mã web, rồi khai báo ở Google Search Console. Tải lại khi có thêm nhiều bài.</p>
      </The>
    </>
  );
}

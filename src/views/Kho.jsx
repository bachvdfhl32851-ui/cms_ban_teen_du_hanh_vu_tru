import { useState } from "react";
import { goi } from "../api.js";
import { BUOC, linkBai, MUC, PUB, tenMuc, TEN_BUOC } from "../hang.js";
import { canChuY, useCms } from "../kho-du-lieu.jsx";
import { boDau, ngayGio, slugify } from "../tien-ich.js";
import { Bang, Diem, LinkNut, NhanBuoc, NhanPub, O, The, Trong } from "../ui.jsx";

const CHU_Y = { mine: "Bài giao cho bạn", recheck: "Nguồn cần kiểm tra lại", nodate: "Thiếu nguồn hoặc ngày kiểm tra", stale: "Lâu chưa cập nhật" };
const XEP = {
  moi: ["Mới thay đổi", (a, b) => b.updated_at.localeCompare(a.updated_at)], dang: ["Ngày đăng mới nhất", (a, b) => (b.dangLuc || "").localeCompare(a.dangLuc || "")],
  diem: ["Điểm hoàn thiện thấp trước", (a, b) => a.diem - b.diem], ten: ["Tiêu đề A → Z", (a, b) => a.f.title.localeCompare(b.f.title, "vi")],
};

export function TaoNhap() {
  const { lam, ban } = useCms();
  const tao = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), title = f.get("title").trim();
    const id = await lam(() => goi("article_create", { p_title: title, p_slug: slugify(title) || "bai-viet", p_section: f.get("section") }), "Đã tạo bản nháp.");
    if (id !== false) location.hash = "#/bai/" + id;
  };
  return (
    <The ic="them" ten="Viết bài mới">
      <form className="hang day" onSubmit={tao}>
        <O ten="Tiêu đề" className="gian"><input name="title" maxLength="200" required /></O>
        <O ten="Chuyên mục"><select name="section">{Object.entries(MUC).map(([k, m]) => <option key={k} value={k}>{m.ten}</option>)}</select></O>
        <button className="nut chinh" disabled={ban}>Tạo bản nháp</button>
      </form>
    </The>
  );
}

export default function Kho({ con: tt }) {
  const { bai, can, thangCu, toi, nguoi } = useCms();
  const [muc, setMuc] = useState(""), [q, setQ] = useState(""), [xep, setXep] = useState("moi");
  const tu = boDau(q.trim());
  const loc = bai.filter((a) => {
    if (tt && PUB[tt] && a.tt !== tt) return false;
    if (tt && TEN_BUOC[tt] && a.stage !== tt) return false;
    if (tt && CHU_Y[tt] && !canChuY([a], thangCu, toi.user_id)[tt].length) return false;
    if (muc && muc !== a.f.section && muc !== `${a.f.section}/${a.f.tag}`) return false;
    return !tu || boDau(`${a.f.title} ${a.f.author}`).includes(tu);
  }).sort(XEP[xep][1]);
  return (
    <>
      {can("draft:write") && <TaoNhap />}
      <The>
        <div className="hang loc" role="search">
          <O ten="Trạng thái"><select value={tt} onChange={(e) => { location.hash = "#/kho/" + e.target.value; }}>
            <option value="">Tất cả</option>
            {[["Trên web", Object.entries(PUB)], ["Đang xử lý", BUOC], ["Cần chú ý", Object.entries(CHU_Y)]].map(([g, ds]) => <optgroup key={g} label={g}>{ds.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</optgroup>)}
          </select></O>
          <O ten="Chuyên mục"><select value={muc} onChange={(e) => setMuc(e.target.value)}>
            <option value="">Tất cả</option>{Object.entries(MUC).map(([k, m]) => <optgroup key={k} label={m.ten}><option value={k}>Cả {m.ten}</option>{m.tags.map((t) => <option key={t} value={`${k}/${t}`}>{t}</option>)}</optgroup>)}
          </select></O>
          <O ten="Tìm tiêu đề, tác giả" className="gian"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></O>
          <O ten="Sắp xếp"><select value={xep} onChange={(e) => setXep(e.target.value)}>{Object.entries(XEP).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></O>
        </div>
        <p className="mo" role="status">{loc.length} / {bai.length} bài</p>
        {loc.length ? (
          <Bang cot={["Bài", "Trên web", "Đang xử lý", "Hoàn thiện", "Người được giao", "Thay đổi", ""]}>
            {loc.map((a) => (
              <tr key={a.id}>
                <td className="rong"><a href={"#/bai/" + a.id}><b>{a.f.title}</b></a><small>{tenMuc(a.f)}{a.ghim && " · đang ghim"}</small></td>
                <td><NhanPub tt={a.tt} />{a.dangLuc && <small>{ngayGio(a.dangLuc)}</small>}</td><td><NhanBuoc a={a} /></td><td><Diem n={a.diem} /></td>
                <td>{nguoi(a.assignee) || <span className="mo">Chưa giao</span>}</td><td>{ngayGio(a.updated_at)}</td>
                <td className="nuts"><LinkNut nho ic="sua" href={"#/bai/" + a.id}>Mở</LinkNut>{a.tt === "published" && <LinkNut nho ic="ngoai" href={linkBai(a.slug)} target="_blank" rel="noopener">Web</LinkNut>}</td>
              </tr>
            ))}
          </Bang>
        ) : <Trong>{bai.length ? <p>Không có bài khớp bộ lọc.</p> : <p>Kho đang trống. {can("draft:write") ? "Viết bài đầu tiên ở khung phía trên." : ""}</p>}</Trong>}
      </The>
    </>
  );
}

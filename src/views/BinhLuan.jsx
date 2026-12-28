import { useEffect, useState } from "react";
import { goi, loi, tatCa } from "../api.js";
import { linkBai } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { cat, ngayGio } from "../tien-ich.js";
import { bao, hoi, Nut, The, Trong } from "../ui.jsx";

export default function BinhLuan() {
  const { binhLuan, bai, nguoi, lam, ban } = useCms();
  const [cu, setCu] = useState(new Map());   // tên của bài nằm trong mã web
  useEffect(() => { tatCa("view_keys", "key,title", "key").then((x) => setCu(new Map(x.map((k) => [k.key, k.title])))).catch((e) => bao(loi(e), true)); }, []);
  const ten = (slug) => bai.find((a) => a.slug === slug)?.f.title || cu.get(slug) || slug;
  const theo = (k) => binhLuan.filter((b) => b.trang_thai === k);
  const cho = theo("cho"), hien = theo("hien").reverse(), an = theo("an").reverse();   // chờ: cũ trước; còn lại: mới trước
  const dat = (b, p_to, xong) => lam(() => goi("comment_set", { p_id: b.id, p_to }), xong);
  const xoa = async (b) => (await hoi({ tieuDe: "Xóa bình luận", noiDung: `Xóa hẳn bình luận “${cat(b.noi_dung, 80)}” của ${b.ten}? Không khôi phục được.`, nut: "Xóa", nguyHiem: true })) && lam(() => goi("comment_delete", { p_id: b.id }), "Đã xóa bình luận.");
  const danhSach = (ds) => (
    <ul className="binh-luan">{ds.map((b) => (
      <li key={b.id}>
        <div><b>{b.ten}</b><p>{b.noi_dung}</p>
          <small><a href={linkBai(b.bai)} target="_blank" rel="noopener">{cat(ten(b.bai), 70)}</a> · gửi {ngayGio(b.tao_luc)}{b.xu_ly_luc && ` · ${nguoi(b.xu_ly_boi) || "thành viên cũ"} xử lý ${ngayGio(b.xu_ly_luc)}`}</small></div>
        <div className="nuts">
          {ds !== hien && <Nut nho kieu="chinh" ic="dat" disabled={ban} onClick={() => dat(b, "hien", "Đã duyệt, bình luận hiện trên web.")}>Duyệt</Nut>}
          {ds !== an && <Nut nho disabled={ban} onClick={() => dat(b, "an", "Đã ẩn bình luận.")}>Ẩn</Nut>}
          <Nut nho kieu="do" ic="xoa" disabled={ban} nhan={`Xóa bình luận của ${b.ten}`} onClick={() => xoa(b)} />
        </div>
      </li>
    ))}</ul>
  );
  return (
    <>
      <The ic="noi" ten={`Chờ duyệt (${cho.length})`}>
        {cho.length ? danhSach(cho) : <Trong><p>Không có bình luận nào đang chờ.</p></Trong>}
        <p className="mo">Độc giả là tuổi teen: đừng duyệt bình luận có họ tên thật, số điện thoại, địa chỉ, lời công kích hay link lạ.</p>
      </The>
      <The ic="mat" ten={`Đang hiện trên web (${hien.length})`}>{hien.length ? danhSach(hien) : <Trong><p>Chưa có bình luận nào trên web.</p></Trong>}</The>
      {an.length > 0 && <The ic="khoa" ten={`Đã ẩn (${an.length})`}>{danhSach(an)}</The>}
    </>
  );
}

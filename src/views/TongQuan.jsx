import { useEffect, useState } from "react";
import { goi } from "../api.js";
import { BUOC, PUB, VAI } from "../hang.js";
import { canChuY, useCms } from "../kho-du-lieu.jsx";
import { ngay, ngayGio, so } from "../tien-ich.js";
import { NhanPub, The } from "../ui.jsx";

const O = ({ n, ten, href, gap }) => { const T = href ? "a" : "div"; return <T className={"o-so" + (gap && n > 0 ? " gap" : "")} href={href}><b>{n === null ? "…" : so(n)}</b><span>{ten}</span></T>; };

export default function TongQuan() {
  const { bai, toi, can, kenh, lich, thangCu, nguoi } = useCms();
  const [xem, setXem] = useState(null);
  const xemDuoc = can("analytics:view"), vaoKho = can("draft:write", "source:review", "content:approve", "content:publish"), phat = can("distribution:schedule") ? "#/phat-hanh" : undefined;
  useEffect(() => { if (xemDuoc) goi("view_stats", { p_days: 7 }).then(setXem).catch(() => {}); }, [xemDuoc]);
  const kho = (k) => (vaoKho ? "#/kho/" + k : undefined), dem = (k) => bai.filter((a) => a.tt === k).length;
  const y = canChuY(bai, thangCu, toi.user_id), nay = Date.now(), mai = nay + 864e5;
  const cho = lich.filter((l) => l.status === "planned");
  const sap = bai.filter((a) => a.tt === "scheduled").sort((a, b) => a.dangLuc.localeCompare(b.dangLuc)).slice(0, 6);
  return (
    <>
      <section className="chao"><h2>Chào {nguoi(toi.user_id)}</h2><p>Hôm nay {ngay(nay)}. Bạn là {VAI[toi.role]}. Kho có {bai.length} bài viết trong CMS.</p></section>
      <div className="luoi2">
        <The ic="kho" ten="Bài viết"><div className="cac-o">{Object.entries(PUB).map(([k, t]) => <O key={k} n={dem(k)} ten={t} href={kho(k)} />)}</div></The>
        <The ic="sua" ten="Đang xử lý"><div className="cac-o">{BUOC.map(([k, t]) => <O key={k} n={bai.filter((a) => a.stage === k).length} ten={t} href={kho(k)} />)}</div></The>
        <The ic="chuy" ten="Cần chú ý"><div className="cac-o">
          <O n={y.mine.length} ten="Bài giao cho bạn" href={kho("mine")} /><O n={y.recheck.length} ten="Nguồn cần kiểm tra lại" href={kho("recheck")} gap />
          <O n={y.nodate.length} ten="Thiếu nguồn hoặc ngày kiểm tra" href={kho("nodate")} /><O n={y.stale.length} ten={`Quá ${thangCu} tháng chưa cập nhật`} href={kho("stale")} gap /></div></The>
        <The ic="gui" ten="Phát hành đa kênh"><div className="cac-o">
          <O n={cho.filter((l) => new Date(l.at) <= nay).length} ten="Tới giờ, cần đăng" href={phat} gap /><O n={lich.filter((l) => l.status === "failed").length} ten="Đăng lỗi" href={phat} gap />
          <O n={cho.filter((l) => new Date(l.at) > nay && new Date(l.at) <= mai).length} ten="Trong 24 giờ tới" href={phat} /><O n={kenh.filter((k) => k.status === "pending").length} ten="Bản kênh chờ duyệt" href={phat} /></div></The>
        {xemDuoc && <The ic="bieu" ten="Lượt xem 7 ngày"><div className="cac-o"><O n={xem ? xem.total : null} ten="Lượt xem toàn web" href="#/analytics" /></div>
          {xem?.pages.length > 0 && <ol className="xep">{xem.pages.slice(0, 3).map((p) => <li key={p.key}><span>{p.title}</span><b>{so(p.n)}</b></li>)}</ol>}</The>}
        <The ic="lich" ten="Sắp đăng">{sap.length ? <ul className="ds">{sap.map((a) => <li key={a.id}>{vaoKho ? <a href={"#/bai/" + a.id}>{a.f.title}</a> : <span>{a.f.title}</span>}<small>{ngayGio(a.dangLuc)}</small></li>)}</ul> : <p className="mo">Không có bài nào đang hẹn giờ.</p>}</The>
      </div>
      {bai.length > 0 && vaoKho && <The ic="vong" ten="Vừa thay đổi"><ul className="ds">{bai.slice(0, 5).map((a) => <li key={a.id}><span><a href={"#/bai/" + a.id}>{a.f.title}</a> <NhanPub tt={a.tt} /></span><small>{ngayGio(a.updated_at)}</small></li>)}</ul></The>}
    </>
  );
}

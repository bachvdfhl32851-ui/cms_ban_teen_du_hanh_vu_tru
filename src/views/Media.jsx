import { useEffect, useState } from "react";
import { dsAnh, loi, taiAnh, urlAnh, xoaAnh } from "../api.js";
import { useCms } from "../kho-du-lieu.jsx";
import { bao, chepChu, hoi, Hop, Nut, The, Trong } from "../ui.jsx";
import { ngay, so } from "../tien-ich.js";

export function useAnh() {
  const { bai } = useCms();
  const [ds, setDs] = useState(null);
  const tai = () => dsAnh().then(setDs).catch((e) => { bao(loi(e), true); setDs((x) => x || []); });
  useEffect(() => { tai(); }, []);
  const chu = bai.map((a) => [a, JSON.stringify([a.live, a.work])]);
  return [ds?.map((x) => { const url = urlAnh(x.name); return { ten: x.name, url, luc: x.created_at, nang: x.metadata?.size, dung: chu.filter(([, c]) => c.includes(url)).map(([a]) => a) }; }), tai];
}

/* Nút chọn file, báo tiến trình bằng chữ trên nút */
export function NutTai({ khiXong, children = "Tải ảnh lên", nhieu, disabled }) {
  const [dang, setDang] = useState(false);
  const chon = async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    if (!files.length) return;
    setDang(true);
    try { for (const f of files) await khiXong(await taiAnh(f)); } catch (err) { bao(loi(err), true); }
    setDang(false);
  };
  return <label className={"nut chon-file" + (dang || disabled ? " tat" : "")}>{dang ? "Đang tải lên…" : children}<input type="file" accept="image/*" multiple={nhieu} disabled={dang || disabled} onChange={chon} /></label>;
}

export function ChonAnh({ khiChon, dong }) {
  const [ds] = useAnh();
  return (
    <Hop tieuDe="Chọn ảnh trong kho" rong onDong={dong}>
      {!ds ? <p>Đang tải…</p> : ds.length ? <ul className="kho-anh">{ds.map((x) => <li key={x.ten}><button type="button" onClick={() => { khiChon(x.url); dong(); }}><img src={x.url} alt={x.ten} loading="lazy" /></button></li>)}</ul> : <Trong><p>Kho chưa có ảnh nào.</p></Trong>}
    </Hop>
  );
}

export default function Media() {
  const { can } = useCms(), [ds, tai] = useAnh(), [loc, setLoc] = useState(false);
  const hien = ds?.filter((x) => !loc || !x.dung.length);
  const xoa = async (x) => {
    if (!(await hoi({ tieuDe: "Xóa ảnh", noiDung: "Xóa hẳn ảnh này khỏi kho? Không khôi phục được. Nếu một phiên bản cũ trong lịch sử bài còn dùng ảnh, phiên bản đó sẽ mất ảnh.", nut: "Xóa ảnh", nguyHiem: true }))) return;
    try { await xoaAnh(x.ten); bao("Đã xóa ảnh."); } catch (e) { bao(loi(e), true); }
    tai();
  };
  return (
    <The ic="anh" ten="Kho ảnh" phu={ds && `${ds.length} ảnh`}>
      <div className="hang">{can("draft:write") && <NutTai nhieu khiXong={tai} />}<label className="tich"><input type="checkbox" checked={loc} onChange={(e) => setLoc(e.target.checked)} /> Chỉ ảnh chưa bài nào dùng</label></div>
      {!ds ? <p className="mo">Đang tải…</p> : hien.length ? (
        <ul className="kho-anh">{hien.map((x) => (
          <li key={x.ten}><img src={x.url} alt="" loading="lazy" /><div><small title={x.ten}>{ngay(x.luc)}{x.nang ? ` · ${so(Math.ceil(x.nang / 1024))} KB` : ""}</small>
            <small>{x.dung.length ? <>Dùng ở {x.dung.map((a, i) => <span key={a.id}>{i > 0 && ", "}<a href={"#/bai/" + a.id}>{a.f.title}</a></span>)}</> : "Chưa bài nào dùng"}</small>
            <span className="nuts"><Nut nho ic="chep" nhan="Sao chép link ảnh" onClick={() => chepChu(x.url)} />{!x.dung.length && <Nut nho kieu="do" ic="xoa" nhan={`Xóa ảnh ${x.ten}`} onClick={() => xoa(x)} />}</span></div></li>
        ))}</ul>
      ) : <Trong><p>{ds.length ? "Ảnh nào cũng đang được dùng." : "Kho chưa có ảnh nào. Ảnh tải lên khi soạn bài cũng nằm ở đây."}</p></Trong>}
    </The>
  );
}

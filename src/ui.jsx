import { useEffect, useRef, useState } from "react";
import { PUB, TEN_BUOC } from "./hang.js";

const NET = {
  luoi: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", kho: "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01", cot: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z",
  dat: "M20 12a8 8 0 1 1-4-6.9M9 11.5l3 3 7.5-8", the: "M4 4h7l9 9-7 7-9-9zM8 8h.01", anh: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 3-3L20 16M15.5 9h.01",
  nguoi: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2 .8 3 2.8 3 5.5", tim: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5",
  gui: "M20.5 3.5 3 10l7 3.5L13.5 21z M20.5 3.5 10 13.5", bieu: "M4 4v16h16M8 16v-5M12 16V7M16 16v-3", cat: "M4 5h16v4H4zM5.5 9v10h13V9M10 13h4", ra: "M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5",
  menu: "M4 7h16M4 12h16M4 17h16", dong: "M6 6l12 12M18 6 6 18", them: "M12 5v14M5 12h14", tai: "M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14", khoa: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  lich: "M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7", link: "M10 14 14 10M8.5 11 6 13.5a3.2 3.2 0 0 0 4.5 4.5L13 15.5M11 8.5 13.5 6a3.2 3.2 0 0 1 4.5 4.5L15.5 13", vong: "M19 12a7 7 0 1 1-2-5l2 2M19 4.5V9h-4.5",
  mat: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", xoa: "M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13", trai: "M14.5 6 8.5 12l6 6", phai: "M9.5 6l6 6-6 6",
  chuy: "M12 4 2.5 20h19zM12 10v4.5M12 17.2v.01", tin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.7v.01", chep: "M9 9h11v11H9zM15 9V4H4v11h5", sua: "M4 20h4L19.5 8.5l-4-4L4 16zM13 7l4 4", ngoai: "M13 4h7v7M20 4l-9.5 9.5M18 14v6H4V6h6", ghim: "M9 4h6l-1 6 3.5 3.5h-11L10 10zM12 13.5V21", noi: "M20 5H4v11h4v4l4.5-4H20z",
};
export const Ic = ({ ten }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={NET[ten]} /></svg>;
export const Nut = ({ ic, kieu = "", nho, nhan, children, ...p }) => <button type="button" className={`nut ${kieu} ${nho ? "nho" : ""} ${children ? "" : "tron"}`} aria-label={nhan} title={children ? undefined : nhan} {...p}>{ic && <Ic ten={ic} />}{children}</button>;
export const LinkNut = ({ ic, kieu = "", nho, children, ...p }) => <a className={`nut ${kieu} ${nho ? "nho" : ""}`} {...p}>{ic && <Ic ten={ic} />}{children}</a>;
export const MoWeb = ({ href, children = "Xem trên web" }) => <LinkNut ic="ngoai" nho href={href} target="_blank" rel="noopener">{children}</LinkNut>;

export const The = ({ ic, ten, phu, children, className = "", ...p }) => (
  <section className={"the " + className} {...p}>{ten && <h2>{ic && <Ic ten={ic} />}<span>{ten}</span>{phu && <span className="phu">{phu}</span>}</h2>}{children}</section>
);
export const Trong = ({ children }) => <div className="trong">{children}</div>;
export const Bao = ({ mau = "", ic = "tin", nut, children }) => <div className={"bao " + mau}><Ic ten={ic} /><div>{children}{nut && <div className="hang">{nut}</div>}</div></div>;
export const NhanPub = ({ tt }) => <span className={"nhan p-" + tt}>{PUB[tt]}</span>;
export const NhanBuoc = ({ a }) => (a.stage ? <><span className={"nhan b-" + a.stage}>{TEN_BUOC[a.stage]}</span>{a.rejected && <span className="nhan do">Bị từ chối</span>}</> : <span className="mo">—</span>);
export const Diem = ({ n }) => <span className="diem"><i className={n < 50 ? "thap" : n < 75 ? "vua" : ""}><b style={{ width: n + "%" }} /></i>{n}</span>;
export const O = ({ ten, dem, goi, children, className = "" }) => <label className={"o " + className}><span className="ten">{ten}{dem}</span>{children}{goi && <small>{goi}</small>}</label>;
export const Dem = ({ n, max, min = 0 }) => <small className={"dem" + (n > max || (n > 0 && n < min) ? " qua" : "")}>{n}/{max}</small>;
export const Bang = ({ cot, children, className = "" }) => (
  <div className="cuon"><table className={className}><thead><tr>{cot.map((c, i) => <th key={i} scope="col" className={typeof c === "object" ? "so" : undefined}>{(typeof c === "object" ? c.so : c) || <span className="an">Thao tác</span>}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);

/* ---------- thông báo góc màn hình ---------- */
let phat;
export const bao = (chu, xau = false) => phat?.({ chu, xau, k: Date.now() });
export function KhungBao() {
  const [b, setB] = useState(null);
  phat = setB;
  useEffect(() => { if (!b) return; const t = setTimeout(() => setB(null), b.xau ? 8000 : 3500); return () => clearTimeout(t); }, [b]);
  return <div className="toast-cho" role="status">{b && <div key={b.k} className={"toast" + (b.xau ? " xau" : "")}><span>{b.chu}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setB(null)}><Ic ten="dong" /></button></div>}</div>;
}

/* ---------- hộp thoại ---------- */
export function Hop({ tieuDe, rong, onDong, children }) {
  const el = useRef(null);
  useEffect(() => { el.current.showModal(); }, []);
  return (
    <dialog ref={el} className={rong ? "rong" : ""} aria-label={tieuDe} onClose={onDong} onClick={(e) => e.target === el.current && el.current.close()}>
      <div className="hop"><header><h2>{tieuDe}</h2><Nut ic="dong" nhan="Đóng" onClick={() => el.current.close()} /></header>{children}</div>
    </dialog>
  );
}
let moHoi;
/* Hỏi người dùng rồi chờ trả lời. Trả về null nếu hủy, true nếu đồng ý, hoặc chữ đã nhập nếu có ô nhập. */
export const hoi = (h) => new Promise((tra) => moHoi({ ...h, tra }));
export function KhungHoi() {
  const [h, setH] = useState(null);
  moHoi = setH;
  if (!h) return null;
  const xong = (v) => { h.tra(v); setH(null); };
  return (
    <Hop key={h.tieuDe + h.noiDung} tieuDe={h.tieuDe} onDong={() => xong(null)}>
      <form onSubmit={(e) => { e.preventDefault(); xong(h.nhap ? new FormData(e.target).get("v").trim() || null : true); }}>
        {h.noiDung && <p>{h.noiDung}</p>}
        {h.nhap && <O ten={h.nhap.ten}>{h.nhap.type ? <input name="v" type={h.nhap.type} defaultValue={h.nhap.value} required autoFocus /> : <textarea name="v" rows="4" maxLength="900" required autoFocus />}</O>}
        <footer><Nut onClick={() => xong(null)}>Hủy</Nut><button className={"nut " + (h.nguyHiem ? "do" : "chinh")}>{h.nut || "Đồng ý"}</button></footer>
      </form>
    </Hop>
  );
}
export const chepChu = async (s) => { try { await navigator.clipboard.writeText(s); bao("Đã sao chép."); } catch { bao("Trình duyệt không cho sao chép, hãy bôi đen rồi chép tay.", true); } };

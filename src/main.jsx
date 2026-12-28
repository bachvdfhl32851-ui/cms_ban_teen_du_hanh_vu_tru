import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { linkLoi, loi, ok, sb, tuThuMoi } from "./api.js";
import { CmsProvider, useCms } from "./kho-du-lieu.jsx";
import { VAI, WEB } from "./hang.js";
import { bao, Ic, KhungBao, KhungHoi, LinkNut, Nut, O, The, Trong } from "./ui.jsx";
import TongQuan from "./views/TongQuan.jsx";
import Kho from "./views/Kho.jsx";
import SoanBai from "./views/SoanBai.jsx";
import HangCho from "./views/HangCho.jsx";
import PheDuyet from "./views/PheDuyet.jsx";
import BinhLuan from "./views/BinhLuan.jsx";
import ChuyenMuc from "./views/ChuyenMuc.jsx";
import Media from "./views/Media.jsx";
import ThanhVien from "./views/ThanhVien.jsx";
import Seo from "./views/Seo.jsx";
import PhatHanh from "./views/PhatHanh.jsx";
import Analytics from "./views/Analytics.jsx";
import CaiDat from "./views/CaiDat.jsx";
import "./admin.css";

const SOAN = ["draft:write", "source:review", "content:approve", "content:publish"];
/* đường dẫn, tên, hình, cần ít nhất một trong các quyền, màn hình */
const MENU = [
  ["tong-quan", "Tổng quan", "luoi", ["admin:access"], TongQuan],
  ["kho", "Kho nội dung", "kho", SOAN, Kho],
  ["hang-cho", "Hàng chờ biên tập", "cot", SOAN, HangCho],
  ["phe-duyet", "Phê duyệt", "dat", ["content:approve", "content:publish"], PheDuyet],
  ["binh-luan", "Bình luận", "noi", ["comments:moderate"], BinhLuan],
  ["chuyen-muc", "Chuyên mục / Hashtag", "the", ["categories:manage", "taxonomy:manage"], ChuyenMuc],
  ["media", "Media", "anh", ["media:manage"], Media],
  ["thanh-vien", "Thành viên / Quyền", "nguoi", ["roles:manage"], ThanhVien],
  ["seo", "SEO", "tim", SOAN, Seo],
  ["phat-hanh", "Phát hành đa kênh", "gui", ["distribution:schedule"], PhatHanh],
  ["analytics", "Analytics", "bieu", ["analytics:view"], Analytics],
  ["cai-dat", "Lưu trữ / Cài đặt", "cat", ["admin:access"], CaiDat],
];
const docDuong = () => { const [ten = "", ...con] = location.hash.replace(/^#\/?/, "").split("/"); return { ten: ten || "tong-quan", con: decodeURIComponent(con.join("/")) }; };

function Khung() {
  const { bai, binhLuan, toi, can, ban, nguoi } = useCms();
  const [duong, setDuong] = useState(docDuong), [mo, setMo] = useState(false);
  useEffect(() => {
    const doi = () => { setDuong(docDuong()); setMo(false); scrollTo(0, 0); document.getElementById("tieu-de")?.focus({ preventScroll: true }); };
    addEventListener("hashchange", doi); return () => removeEventListener("hashchange", doi);
  }, []);
  const menu = MENU.filter((m) => can(...m[3]));
  const laBai = duong.ten === "bai";
  const muc = MENU.find((m) => m[0] === (laBai ? "kho" : duong.ten)) || MENU[0];
  const Man = laBai ? SoanBai : muc[4], tieuDe = laBai ? "Trình soạn bài" : muc[1];
  useEffect(() => { document.title = `${tieuDe} – Tòa soạn Bản Teen`; }, [tieuDe]);
  const cho = { "hang-cho": bai.filter((a) => a.stage && a.stage !== "approval").length, "phe-duyet": bai.filter((a) => a.stage === "approval").length, "binh-luan": binhLuan.filter((b) => b.trang_thai === "cho").length };
  const ra = () => sb.auth.signOut({ scope: "local" });

  if (!can("admin:access")) return (
    <div className="cua"><The ten="Tài khoản chưa được giao vai trò"><p>Bạn đang đăng nhập bằng {toi.email || "tài khoản này"}. Nhờ Quản trị viên vào mục Thành viên / Quyền để giao vai trò, rồi tải lại trang.</p><div className="hang"><Nut kieu="chinh" onClick={() => location.reload()}>Tải lại</Nut><Nut onClick={ra}>Đăng xuất</Nut></div></The></div>
  );
  return (
    <div className="app">
      <a className="bo-qua" href="#noi-dung" onClick={(e) => { e.preventDefault(); document.getElementById("noi-dung").focus(); }}>Tới nội dung chính</a>
      {ban && <div className="chay" aria-hidden="true" />}
      <aside className={mo ? "ben mo" : "ben"} onKeyDown={(e) => e.key === "Escape" && setMo(false)}>
        <a className="hieu" href="#/tong-quan"><i aria-hidden="true" /><span><b>Bản Teen</b><small>Tòa soạn du hành vũ trụ</small></span></a>
        <nav aria-label="Các mục quản trị">{menu.map(([k, ten, ic]) => <a key={k} href={"#/" + k} aria-current={k === muc[0] ? "page" : undefined}><Ic ten={ic} /><span>{ten}</span>{cho[k] > 0 && <b className="so-cho">{cho[k]}<span className="an"> đang chờ</span></b>}</a>)}</nav>
        <a className="ve-web" href={WEB} target="_blank" rel="noopener"><Ic ten="ngoai" />Mở banteen.io.vn</a>
      </aside>
      {mo && <div className="man" onClick={() => setMo(false)} />}
      <div className="than">
        <header className="dau">
          <Nut className="nut tron mo-menu" ic="menu" nhan="Mở menu" aria-expanded={mo} onClick={() => setMo(true)} />
          <h1 id="tieu-de" tabIndex="-1">{tieuDe}</h1>
          <div className="toi"><span><b>{nguoi(toi.user_id)}</b><small>{VAI[toi.role]}</small></span></div>
          <Nut ic="ra" nho nhan="Đăng xuất" onClick={ra} />
        </header>
        <main id="noi-dung" tabIndex="-1">{can(...muc[3]) ? <Man key={duong.ten + (laBai ? duong.con : "")} con={duong.con} /> : <Trong><p><b>Vai trò {VAI[toi.role]} không dùng mục này.</b></p><LinkNut href="#/tong-quan">Về Tổng quan</LinkNut></Trong>}</main>
      </div>
    </div>
  );
}

function DatMatKhau({ xong }) {
  const [ban, setBan] = useState(false), [msg, setMsg] = useState("");
  const luu = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (f.get("password") !== f.get("again")) return setMsg("Hai mật khẩu chưa giống nhau.");
    setBan(true); setMsg("");
    try { ok(await sb.auth.updateUser({ password: f.get("password") })); bao("Đã đặt mật khẩu."); xong(); } catch (err) { setMsg(loi(err)); setBan(false); }
  };
  return (
    <form onSubmit={luu}>
      <h1>Đặt mật khẩu</h1>
      <O ten="Mật khẩu mới" goi="Ít nhất 10 ký tự, đừng dùng lại mật khẩu ở nơi khác."><input name="password" type="password" autoComplete="new-password" minLength="10" required /></O>
      <O ten="Nhập lại mật khẩu"><input name="again" type="password" autoComplete="new-password" minLength="10" required /></O>
      <p className="loi" role="alert">{msg}</p>
      <button className="nut chinh" disabled={ban}>{ban ? "Đang lưu…" : "Lưu mật khẩu"}</button>
    </form>
  );
}

function DangNhap() {
  const [ban, setBan] = useState(false), [msg, setMsg] = useState(linkLoi ? "Link đã hết hạn hoặc đã dùng. Hãy nhờ Quản trị viên gửi lại thư mời." : "");
  const vao = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setBan(true); setMsg("");
    try { ok(await sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") })); } catch (err) { setMsg(loi(err)); setBan(false); }
  };
  return (
    <form onSubmit={vao}>
      <div className="hieu"><i aria-hidden="true" /><span><b>Bản Teen</b><small>Khu quản trị nội dung</small></span></div>
      <h1>Đăng nhập</h1>
      <O ten="Email"><input name="email" type="email" autoComplete="username" required /></O>
      <O ten="Mật khẩu"><input name="password" type="password" autoComplete="current-password" required /></O>
      <p className="loi" role="alert">{msg}</p>
      <button className="nut chinh" disabled={ban}>{ban ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      <a href={WEB}>Về trang web</a>
    </form>
  );
}

const Cho = (hong, thuLai) => <div className="cua">{hong ? <The ten="Chưa tải được dữ liệu"><p>{hong}</p><div className="hang"><Nut kieu="chinh" onClick={thuLai}>Thử lại</Nut><Nut onClick={() => sb.auth.signOut({ scope: "local" })}>Đăng xuất</Nut></div></The> : <p className="dang-tai" role="status">Đang tải dữ liệu…</p>}</div>;

function App() {
  const [uid, setUid] = useState(undefined), [datMk, setDatMk] = useState(tuThuMoi);
  useEffect(() => { const { data } = sb.auth.onAuthStateChange((_, phien) => setUid(phien?.user.id ?? null)); return () => data.subscription.unsubscribe(); }, []);
  if (uid === undefined) return Cho();
  if (!uid) return <div className="cua"><DangNhap /></div>;
  if (datMk) return <div className="cua"><DatMatKhau xong={() => setDatMk(false)} /></div>;
  return <CmsProvider key={uid} uid={uid} khiCho={Cho}><Khung /></CmsProvider>;
}

createRoot(document.getElementById("root")).render(
  sb ? <><App /><KhungHoi /><KhungBao /></> : <div className="cua"><The ten="Chưa cấu hình Supabase"><p>Thiếu VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY. Xem HUONG_DAN.md.</p></The></div>
);

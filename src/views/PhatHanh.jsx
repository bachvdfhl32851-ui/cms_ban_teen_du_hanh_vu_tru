import { useState } from "react";
import { ok, sb } from "../api.js";
import { KENH, KENH_NGAN, LICH_ST } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { ics, utm } from "../kenh.js";
import { gio, gioToi, ngayGio, oNhap, taiVe, ymd } from "../tien-ich.js";
import { bao, Bang, chepChu, hoi, Hop, Nut, O, The, Trong } from "../ui.jsx";
import BanKenh from "./BanKenh.jsx";

const THU = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

function OLich({ l, bai }) {
  return (
    <>
      <div className="hai"><O ten="Kênh"><select name="channel" defaultValue={l?.channel}>{Object.entries(KENH).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></O>
        <O ten="Ngày giờ đăng"><input name="at" type="datetime-local" defaultValue={oNhap(l?.at || gioToi())} required /></O></div>
      <O ten="Bài"><select name="article_id" defaultValue={l?.article_id || ""} required><option value="">Chọn bài</option>{bai.map((a) => <option key={a.id} value={a.id}>{a.f.title}</option>)}</select></O>
      <O ten="Ghi chú"><input name="note" maxLength="200" defaultValue={l?.note} /></O>
    </>
  );
}
const docLich = (form) => { const f = Object.fromEntries(new FormData(form)); return { ...f, article_id: Number(f.article_id), at: new Date(f.at).toISOString() }; };

export default function PhatHanh() {
  const { bai, kenh, lich, theoId, lam, ban, can } = useCms();
  const [thang, setThang] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [loc, setLoc] = useState(""), [sua, setSua] = useState(null), [chonBai, setChonBai] = useState(""), [link, setLink] = useState("");
  const dung = bai.filter((a) => a.tt !== "archived"), web = bai.filter((a) => a.tt === "published" || a.tt === "scheduled");
  const ten = (id) => theoId(id)?.f.title || "(bài đã xóa)", nay = Date.now();
  const doi = (l, status) => lam(async () => ok(await sb.from("channel_schedule").update({ status }).eq("id", l.id)), status === "done" ? "Đã đánh dấu đã đăng." : "Đã cập nhật lịch.");
  const xoa = async (l) => (await hoi({ tieuDe: "Xóa lịch đăng", noiDung: `Xóa lịch ${KENH[l.channel]} lúc ${ngayGio(l.at)}?`, nut: "Xóa", nguyHiem: true })) && lam(async () => ok(await sb.from("channel_schedule").delete().eq("id", l.id)), "Đã xóa lịch.");
  const viec = [
    ...lich.filter((l) => l.status === "planned" && new Date(l.at) <= nay).map((l) => ({ k: "a" + l.id, chu: `Tới giờ đăng lên ${KENH[l.channel]}`, bai: ten(l.article_id), luc: l.at, nut: <><Nut nho kieu="chinh" disabled={ban} onClick={() => doi(l, "done")}>Đã đăng</Nut><Nut nho disabled={ban} onClick={() => doi(l, "failed")}>Báo lỗi</Nut></> })),
    ...lich.filter((l) => l.status === "failed").map((l) => ({ k: "b" + l.id, chu: `Đăng lỗi trên ${KENH[l.channel]}, cần đăng lại`, bai: ten(l.article_id), luc: l.at, nut: <Nut nho onClick={() => setSua(l)}>Đổi lịch</Nut> })),
    ...kenh.filter((k) => k.status === "approved" && !lich.some((l) => l.article_id === k.article_id && l.channel === k.channel)).map((k) => ({ k: "c" + k.article_id + k.channel, chu: `Bản ${KENH[k.channel]} đã duyệt nhưng chưa xếp lịch`, bai: ten(k.article_id), luc: k.updated_at, nut: <Nut nho onClick={() => setSua({ article_id: k.article_id, channel: k.channel, at: gioToi() })}>Xếp lịch</Nut> })),
  ];
  const y = thang.getFullYear(), m = thang.getMonth(), dau = (thang.getDay() + 6) % 7, soNgay = new Date(y, m + 1, 0).getDate();
  const suKien = [...web.map((a) => ({ id: "w" + a.id, kenh: "web", at: a.dangLuc, ten: a.f.title, st: a.tt === "published" ? "done" : "planned", href: can("draft:write", "content:approve", "source:review") ? "#/bai/" + a.id : undefined })), ...lich.map((l) => ({ id: "l" + l.id, kenh: l.channel, at: l.at, ten: ten(l.article_id), st: l.status, l }))]
    .filter((e) => (!loc || e.kenh === loc) && new Date(e.at) >= thang && new Date(e.at) < new Date(y, m + 1, 1)).sort((a, b) => new Date(a.at) - new Date(b.at));
  const them = async (e) => { e.preventDefault(); const o = e.target; if ((await lam(async () => ok(await sb.from("channel_schedule").insert(docLich(o))), "Đã thêm vào lịch.")) !== false) o.reset(); };
  const taiIcs = () => { const ds = lich.filter((l) => l.status === "planned" && new Date(l.at) > nay && theoId(l.article_id)).map((l) => ({ ...l, title: ten(l.article_id), slug: theoId(l.article_id).slug })); ds.length ? taiVe(`lich-dang-${ymd(nay)}.ics`, ics(ds), "text/calendar") : bao("Chưa có lịch nào sắp tới.", true); };
  const taoUtm = (e) => { e.preventDefault(); const f = new FormData(e.target); setLink(utm(f.get("slug"), f.get("nguon"), f.get("loai"), f.get("dot"))); };
  const bai1 = theoId(chonBai);
  return (
    <>
      <The ic="dat" ten={`Việc cần làm (${viec.length})`}>{viec.length ? <ul className="ds">{viec.map((v) => <li key={v.k}><span><b>{v.chu}</b><small>{v.bai} · {ngayGio(v.luc)}</small></span><span className="nuts">{v.nut}</span></li>)}</ul> : <p className="mo">Không có việc nào. Lịch tới giờ sẽ hiện ở đây để bạn đăng bằng tay rồi đánh dấu.</p>}</The>
      <The ic="lich" ten="Lịch phát hành">
        <div className="hang loc"><Nut ic="trai" nhan="Tháng trước" onClick={() => setThang(new Date(y, m - 1, 1))} /><h3 aria-live="polite">Tháng {m + 1}/{y}</h3><Nut ic="phai" nhan="Tháng sau" onClick={() => setThang(new Date(y, m + 1, 1))} />
          <O ten="Kênh"><select value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">Tất cả</option><option value="web">Website</option>{Object.entries(KENH).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></O><Nut ic="tai" onClick={taiIcs}>Tải lịch nhắc .ics</Nut></div>
        <div className="lich"><div className="thu" aria-hidden="true">{THU.map((t) => <span key={t}>{t}</span>)}</div><ol>{Array.from({ length: dau }, (_, i) => <li key={"t" + i} className="ngoai" aria-hidden="true" />)}{Array.from({ length: soNgay }, (_, i) => {
          const d = new Date(y, m, i + 1), ds = suKien.filter((e) => new Date(e.at).getDate() === i + 1);
          return <li key={i} className={(ymd(d) === ymd(nay) ? "nay" : "") + (ds.length ? "" : " rong")}><time dateTime={ymd(d)}>{i + 1}<i> {THU[(dau + i) % 7]}</i></time>{ds.map((e) => { const T = e.l ? "button" : e.href ? "a" : "span"; return <T key={e.id} type={e.l && "button"} href={e.href} onClick={e.l && (() => setSua(e.l))} className={"su-kien st-" + e.st} title={`${KENH_NGAN[e.kenh]} ${gio(e.at)} ${e.ten}`}><b>{KENH_NGAN[e.kenh]}</b> {gio(e.at)} {e.ten}</T>; })}</li>;
        })}</ol></div>
        <p className="chu-giai"><span className="st-done">Đã đăng</span><span className="st-planned">Chưa đăng</span><span className="st-failed">Đăng lỗi</span></p>
      </The>
      <div className="luoi2">
        <The ic="them" ten="Xếp lịch đăng"><form className="cot-form" onSubmit={them}><OLich bai={dung} /><div><button className="nut chinh" disabled={ban}>Thêm vào lịch</button></div></form></The>
        <The ic="link" ten="Tạo link UTM"><form className="cot-form" onSubmit={taoUtm}>
          <O ten="Bài"><select name="slug" required><option value="">Chọn bài</option>{web.map((a) => <option key={a.id} value={a.slug}>{a.f.title}</option>)}</select></O>
          <div className="hai"><O ten="Nguồn"><input name="nguon" list="nguon" defaultValue="facebook" required /><datalist id="nguon"><option>facebook</option><option>zalo</option><option>tiktok</option><option>email</option></datalist></O><O ten="Loại"><input name="loai" defaultValue="social" required /></O></div>
          <O ten="Tên đợt" goi="Để trống thì dùng đường dẫn bài."><input name="dot" maxLength="80" /></O><div><button className="nut chinh">Tạo link</button></div>
          {link && <div className="hang"><input className="gian" readOnly value={link} aria-label="Link UTM" onFocus={(e) => e.target.select()} /><Nut ic="chep" onClick={() => chepChu(link)}>Sao chép</Nut></div>}</form></The>
      </div>
      <The ic="kho" ten={`Tất cả lịch đăng (${lich.length})`}>{lich.length ? <Bang cot={["Lúc", "Kênh", "Bài", "Trạng thái", ""]}>{[...lich].sort((a, b) => new Date(b.at) - new Date(a.at)).map((l) => (
        <tr key={l.id}><td>{ngayGio(l.at)}</td><td>{KENH[l.channel]}</td><td className="rong">{ten(l.article_id)}{l.note && <small>{l.note}</small>}</td><td><select value={l.status} disabled={ban} aria-label={`Trạng thái lịch ${KENH[l.channel]} ${ngayGio(l.at)}`} onChange={(e) => doi(l, e.target.value)}>{Object.entries(LICH_ST).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td><td className="nuts"><Nut nho ic="sua" onClick={() => setSua(l)}>Sửa</Nut><Nut nho kieu="do" ic="xoa" nhan="Xóa lịch này" onClick={() => xoa(l)} /></td></tr>
      ))}</Bang> : <Trong><p>Chưa có lịch nào.</p></Trong>}</The>
      <The ic="sua" ten="Soạn bản cho từng kênh"><O ten="Bài"><select value={chonBai} onChange={(e) => setChonBai(e.target.value)}><option value="">Chọn bài</option>{dung.map((a) => <option key={a.id} value={a.id}>{a.f.title}</option>)}</select></O>{bai1 && <BanKenh key={bai1.id} a={bai1} />}</The>
      {sua && <Hop tieuDe={sua.id ? "Sửa lịch đăng" : "Xếp lịch đăng"} onDong={() => setSua(null)}><form onSubmit={async (e) => { e.preventDefault(); const x = { ...docLich(e.target), status: "planned" }; if ((await lam(async () => ok(await (sua.id ? sb.from("channel_schedule").update(x).eq("id", sua.id) : sb.from("channel_schedule").insert(x))), "Đã lưu lịch.")) !== false) setSua(null); }}><OLich l={sua} bai={dung} /><footer><Nut onClick={() => setSua(null)}>Hủy</Nut><button className="nut chinh" disabled={ban}>Lưu lịch</button></footer></form></Hop>}
    </>
  );
}

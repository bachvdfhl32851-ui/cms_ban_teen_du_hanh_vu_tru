import { useEffect, useState } from "react";
import { goi, loi } from "../api.js";
import { Bang, Bao, O, The, Trong } from "../ui.jsx";
import { so, ymd } from "../tien-ich.js";

const NGUON = { search: "Công cụ tìm kiếm", social: "Mạng xã hội", internal: "Từ trang khác trong web", direct: "Vào thẳng", other: "Trang web khác" };
const vn = (d, dai) => { const [y, m, n] = d.split("-"); return dai ? `${n}/${m}/${y}` : `${n}/${m}`; };

/* Cột theo ngày; quá 60 ngày thì gộp theo tuần cho dễ đọc */
function gom(tk) {
  const theo = new Map(tk.days.map((d) => [d.day, d.n])), ra = [], t = new Date(tk.from + "T00:00"), nay = ymd(Date.now());
  for (; ymd(t) <= nay; t.setDate(t.getDate() + 1)) ra.push({ tu: ymd(t), den: ymd(t), n: theo.get(ymd(t)) || 0 });
  if (ra.length <= 60) return ra;
  const tuan = [];
  for (let i = ra.length; i > 0; i -= 7) { const k = ra.slice(Math.max(0, i - 7), i); tuan.unshift({ tu: k[0].tu, den: k.at(-1).den, n: k.reduce((s, x) => s + x.n, 0) }); }
  return tuan;
}

function Cot({ ds }) {
  const [chon, setChon] = useState(null);
  const lon = Math.max(1, ...ds.map((d) => d.n)), nac = [1, 2, 5].flatMap((k) => [1, 10, 100, 1e3, 1e4, 1e5].map((m) => k * m)).sort((a, b) => a - b).find((x) => x * 4 >= lon), tran = nac * Math.ceil(lon / nac);
  const nhan = (d) => (d.tu === d.den ? vn(d.tu, true) : `${vn(d.tu)} – ${vn(d.den, true)}`), cach = Math.ceil(ds.length / 7);
  return (
    <figure className="bieu-do">
      <div className="khung" onMouseLeave={() => setChon(null)}>
        {Array.from({ length: tran / nac + 1 }, (_, i) => <span key={i} className="luoi" style={{ bottom: `${(i * nac * 100) / tran}%` }}><i>{so(i * nac)}</i></span>)}
        <div className="cac-cot">{ds.map((d, i) => (
          <div key={d.tu} className={chon === i ? "chon" : ""} tabIndex="0" role="img" aria-label={`${nhan(d)}: ${so(d.n)} lượt xem`} onMouseEnter={() => setChon(i)} onFocus={() => setChon(i)} onBlur={() => setChon(null)}>
            <b style={{ height: `${(d.n * 100) / tran}%` }} />{(ds.length - 1 - i) % cach === 0 && <em>{vn(d.tu)}</em>}
            {chon === i && <span className={"meo" + (i > ds.length / 2 ? " trai" : "")} style={{ bottom: `${Math.min(70, (d.n * 100) / tran)}%` }}><strong>{so(d.n)} lượt</strong>{nhan(d)}</span>}
          </div>))}</div>
      </div>
    </figure>
  );
}

export default function Analytics() {
  const [ngay, setNgay] = useState(28), [tk, setTk] = useState(null), [hong, setHong] = useState("");
  useEffect(() => { let con = true; setHong(""); goi("view_stats", { p_days: ngay }).then((x) => con && setTk(x)).catch((e) => con && setHong(loi(e))); return () => { con = false; }; }, [ngay]);
  if (hong) return <Bao mau="do" ic="chuy">{hong}</Bao>;
  if (!tk) return <p className="mo">Đang tải…</p>;
  const ds = gom(tk);
  return (
    <>
      <The>
        <div className="hang loc"><O ten="Khoảng thời gian"><select value={ngay} onChange={(e) => setNgay(+e.target.value)}>{[[7, "7 ngày qua"], [28, "28 ngày qua"], [90, "90 ngày qua"], [365, "12 tháng qua"]].map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></O></div>
        <p className="so-lon"><b>{so(tk.total)}</b> lượt xem</p>
        {tk.total ? <><h3>Lượt xem {ds.some((d) => d.tu !== d.den) ? "theo tuần" : "theo ngày"}</h3><Cot ds={ds} /></> : <Trong><p>Chưa có lượt xem nào trong khoảng này. Số liệu bắt đầu được ghi từ khi web bản mới chạy.</p></Trong>}
      </The>
      {tk.total > 0 && <div className="luoi2">
        <The ic="mat" ten="Trang được xem nhiều"><Bang cot={["Trang", { so: "Lượt xem" }]}>{tk.pages.slice(0, 20).map((p) => <tr key={p.key}><td>{p.title}</td><td className="so">{so(p.n)}</td></tr>)}</Bang></The>
        <The ic="link" ten="Độc giả tới từ đâu"><Bang cot={["Nguồn", { so: "Lượt xem" }, { so: "Tỷ lệ" }]}>{tk.sources.map((s) => <tr key={s.source}><td>{NGUON[s.source]}<span className="vach"><i style={{ width: `${(s.n * 100) / tk.total}%` }} /></span></td><td className="so">{so(s.n)}</td><td className="so">{Math.round((s.n * 100) / tk.total)}%</td></tr>)}</Bang>
          <details><summary>Xem số liệu từng ngày</summary><Bang cot={["Ngày", { so: "Lượt xem" }]}>{[...tk.days].reverse().map((d) => <tr key={d.day}><td>{vn(d.day, true)}</td><td className="so">{so(d.n)}</td></tr>)}</Bang></details></The>
      </div>}
      <p className="mo">Mỗi lần mở trang tính một lượt, một người xem nhiều lần được tính nhiều lượt. Hệ thống không lưu IP hay thông tin cá nhân nên không biết có bao nhiêu người. Nên dùng để so các bài với nhau và so theo thời gian.</p>
    </>
  );
}

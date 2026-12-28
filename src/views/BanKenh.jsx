/* Bản Facebook / Zalo / TikTok của một bài. Dùng ở Trình soạn bài và Phát hành đa kênh. */
import { useState } from "react";
import { ok, sb } from "../api.js";
import { KENH, KENH_ST } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { dungKenh } from "../kenh.js";
import { bao, chepChu, hoi, Nut, O } from "../ui.jsx";
import { ngayGio } from "../tien-ich.js";

function MotKenh({ a, k, b, sua }) {
  const { lam, ban, can, nguoi } = useCms();
  const [body, setBody] = useState(b.body), [st, setSt] = useState(b.status);
  const duyet = can("content:approve");
  const luu = () => lam(async () => ok(await sb.from("channel_posts").update({ body: body.trim(), status: st, updated_at: new Date().toISOString() }).eq("article_id", a.id).eq("channel", k).select("channel")), `Đã lưu bản ${KENH[k]}.`);
  const doi = (x) => { setBody(x); if (st === "approved" && !duyet) setSt("pending"); };
  return (
    <details className="kenh"><summary><b>{KENH[k]}</b> <span className={"nhan k-" + b.status}>{KENH_ST[b.status]}</span><small>{nguoi(b.updated_by)} {ngayGio(b.updated_at)}</small></summary>
      <textarea rows={k === "tiktok" ? 14 : 8} value={body} readOnly={!sua} aria-label={`Nội dung ${KENH[k]}`} maxLength="5000" onChange={(e) => doi(e.target.value)} />
      <div className="hang day">{sua && <O ten="Trạng thái"><select value={st} onChange={(e) => setSt(e.target.value)}>{Object.entries(KENH_ST).map(([x, t]) => <option key={x} value={x} disabled={x === "approved" && !duyet}>{t}</option>)}</select></O>}
        {sua && <Nut kieu="chinh" disabled={ban || !body.trim() || (body === b.body && st === b.status)} onClick={luu}>Lưu bản {KENH[k]}</Nut>}<Nut ic="chep" onClick={() => chepChu(body)}>Sao chép</Nut></div>
    </details>
  );
}

export default function BanKenh({ a }) {
  const { kenh, can, lam, ban } = useCms();
  const co = kenh.filter((x) => x.article_id === a.id), sua = can("draft:write", "distribution:schedule");
  const dung = async () => {
    if (!a.f.title || !a.f.sapo) return bao("Bài cần có tiêu đề và tóm tắt đã lưu thì mới dựng được.", true);
    if (co.length && !(await hoi({ tieuDe: "Dựng lại bản kênh", noiDung: "Nội dung ba kênh hiện có sẽ bị thay bằng bản mới. Tiếp tục?", nut: "Dựng lại", nguyHiem: true }))) return;
    const moi = Object.entries(dungKenh(a.f, a.slug)).map(([channel, body]) => ({ article_id: a.id, channel, body, status: "draft", updated_at: new Date().toISOString() }));
    lam(async () => ok(await sb.from("channel_posts").upsert(moi)), "Đã dựng bản nháp cho ba kênh. Đọc và sửa lại trước khi đăng.");
  };
  return (
    <>
      <p className="mo">Bản nháp được ghép từ tiêu đề, tóm tắt, hashtag và link bài theo mẫu có sẵn, không dùng AI. CMS không tự đăng lên mạng xã hội: sao chép nội dung rồi đăng bằng tay.</p>
      {Object.keys(KENH).map((k) => { const b = co.find((x) => x.channel === k); return b && <MotKenh key={k + b.updated_at} a={a} k={k} b={b} sua={sua} />; })}
      {sua && <div className="hang"><Nut ic="vong" disabled={ban} onClick={dung}>{co.length ? "Dựng lại từ nội dung bài" : "Dựng bản nháp ba kênh"}</Nut></div>}
    </>
  );
}

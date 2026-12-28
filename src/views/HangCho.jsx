import { useState } from "react";
import { BUOC, tenMuc, TEN_BUOC } from "../hang.js";
import { useCms, useThaoTac } from "../kho-du-lieu.jsx";
import { Diem, Nut } from "../ui.jsx";

export default function HangCho() {
  const { bai, chuyenDuoc, nguoi, ban } = useCms(), tt = useThaoTac();
  const [keo, setKeo] = useState(null), [tren, setTren] = useState("");
  const di = (a, to) => tt.chuyen(a, to, `Đã chuyển sang “${TEN_BUOC[to]}”.`);
  return (
    <>
      <p className="mo">Kéo thẻ sang cột khác hoặc bấm mũi tên. Bài phải qua “Kiểm tra nguồn & SEO” rồi mới gửi duyệt được. Muốn sửa bài đã đăng, mở bài rồi bấm “Tạo bản sửa”.</p>
      <div className="kanban">{BUOC.map(([k, ten], i) => {
        const ds = bai.filter((a) => a.stage === k), nhan = keo && chuyenDuoc(keo, k);
        return (
          <section key={k} aria-label={ten} className={`cot ${nhan ? "nhan-duoc" : ""} ${nhan && tren === k ? "tren" : ""}`}
            onDragOver={(e) => { if (nhan) { e.preventDefault(); setTren(k); } }} onDrop={(e) => { e.preventDefault(); if (nhan) di(keo, k); setKeo(null); }}>
            <h2>{ten} <span className="nhan">{ds.length}</span></h2>
            <ul>{ds.map((a) => {
              const truoc = BUOC[i - 1]?.[0], sau = BUOC[i + 1]?.[0];
              return (
                <li key={a.id} className="the-bai" draggable={!ban && BUOC.some(([x]) => chuyenDuoc(a, x))} onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(a.id)); setKeo(a); }} onDragEnd={() => setKeo(null)}>
                  <a href={"#/bai/" + a.id}>{a.f.title}</a><small>{tenMuc(a.f)}{a.live ? " · bản sửa" : ""}</small>
                  {a.rejected && <span className="nhan do">Bị từ chối</span>}
                  <div><small>{nguoi(a.assignee) || "Chưa giao"}</small><Diem n={a.diem} /></div>
                  <div className="nuts">{truoc && chuyenDuoc(a, truoc) && <Nut nho ic="trai" disabled={ban} nhan={`Đưa “${a.f.title}” về ${TEN_BUOC[truoc]}`} onClick={() => di(a, truoc)} />}{sau && chuyenDuoc(a, sau) && <Nut nho ic="phai" disabled={ban} nhan={`Chuyển “${a.f.title}” sang ${TEN_BUOC[sau]}`} onClick={() => di(a, sau)} />}</div>
                </li>
              );
            })}{!ds.length && <li className="trong">Trống</li>}</ul>
          </section>
        );
      })}</div>
    </>
  );
}

import { useState } from "react";
import { loi, ok, sb, tatCa } from "../api.js";
import { useCms, useThaoTac } from "../kho-du-lieu.jsx";
import { ngayGio, taiVe, ymd } from "../tien-ich.js";
import { bao, Bang, Nut, O, The, Trong } from "../ui.jsx";

export default function CaiDat() {
  const { bai, can, lam, ban, thangCu } = useCms(), tt = useThaoTac(), [dang, setDang] = useState(false);
  const cat = bai.filter((a) => a.tt === "archived");
  const saoLuu = async () => {
    setDang(true);
    try {
      const bang = { articles: "id", posts: "id", article_history: "id", article_notes: "id", channel_posts: "article_id", channel_schedule: "id", hashtags: "name", members: "created_at", binh_luan: "id" };
      const goi = Object.fromEntries(await Promise.all(Object.entries(bang).map(async ([b, xep]) => [b, await tatCa(b, "*", xep)])));
      taiVe(`sao-luu-cms-${ymd(Date.now())}.json`, JSON.stringify({ luc: new Date().toISOString(), ...goi }, null, 1), "application/json");
      bao("Đã tải bản sao lưu.");
    } catch (e) { bao(loi(e), true); }
    setDang(false);
  };
  const doiMk = async (e) => {
    e.preventDefault();
    const o = e.target, f = new FormData(o);
    if (f.get("moi") !== f.get("lai")) return bao("Hai mật khẩu chưa giống nhau.", true);
    if (await lam(async () => { ok(await sb.auth.updateUser({ password: f.get("moi") })); }, "Đã đổi mật khẩu.")) o.reset();
  };
  return (
    <>
      {can("content:archive") && <The ic="cat" ten={`Bài đang lưu trữ (${cat.length})`}>{cat.length ? (
        <Bang cot={["Bài", "Lưu trữ lúc", ""]}>{cat.map((a) => <tr key={a.id}><td className="rong"><a href={"#/bai/" + a.id}><b>{a.f.title}</b></a></td><td>{ngayGio(a.archived_at)}</td><td className="nuts"><Nut nho ic="vong" disabled={ban} onClick={() => tt.khoiPhuc(a)}>Khôi phục</Nut></td></tr>)}</Bang>
      ) : <Trong><p>Chưa có bài nào. Mở một bài rồi bấm “Lưu trữ” ở khung Quy trình để cất bài vào đây.</p></Trong>}</The>}
      <div className="luoi2">
        {can("roles:manage") && <The ic="tai" ten="Sao lưu"><p>Tải về máy toàn bộ bài viết, lịch sử, nhận xét, lịch đăng, bình luận dưới dạng JSON. Ảnh không nằm trong file này.</p><div className="hang"><Nut kieu="chinh" ic="tai" disabled={dang} onClick={saoLuu}>{dang ? "Đang chuẩn bị…" : "Tải bản sao lưu"}</Nut></div></The>}
        {can("roles:manage") && <The ic="lich" ten="Nhắc cập nhật bài cũ">
          <form className="hang day" onSubmit={(e) => { e.preventDefault(); const n = Number(new FormData(e.target).get("n")); lam(async () => ok(await sb.from("settings").update({ value: n }).eq("key", "stale_months")), "Đã lưu."); }}>
            <O ten="Nhắc khi bài quá bao nhiêu tháng chưa sửa"><input key={thangCu} name="n" type="number" min="1" max="60" defaultValue={thangCu} required /></O><button className="nut" disabled={ban}>Lưu</button></form></The>}
        <The ic="khoa" ten="Đổi mật khẩu của bạn">
          <form onSubmit={doiMk} className="cot-form"><O ten="Mật khẩu mới" goi="Ít nhất 10 ký tự, đừng dùng lại mật khẩu ở nơi khác."><input name="moi" type="password" autoComplete="new-password" minLength="10" required /></O><O ten="Nhập lại"><input name="lai" type="password" autoComplete="new-password" minLength="10" required /></O><div className="hang"><button className="nut" disabled={ban}>Đổi mật khẩu</button></div></form></The>
      </div>
    </>
  );
}

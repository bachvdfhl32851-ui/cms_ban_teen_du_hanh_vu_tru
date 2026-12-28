import { ok, sb } from "../api.js";
import { MUC, WEB } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { bao, Bang, Nut, O, The } from "../ui.jsx";

export default function ChuyenMuc() {
  const { bai, hashtags, can, lam, ban } = useCms();
  const dem = (loc) => { const ds = bai.filter(loc); return [ds.length, ds.filter((a) => a.tt === "published").length]; };
  const them = async (e) => {
    e.preventDefault();
    const o = e.target, name = new FormData(o).get("name").replace(/^#+/, "").replace(/\s+/g, " ").trim();
    if (!name) return;
    if (hashtags.some((h) => h.toLowerCase() === name.toLowerCase())) return bao("Hashtag này đã có rồi.", true);
    if (await lam(async () => ok(await sb.from("hashtags").insert({ name })), "Đã thêm hashtag.")) o.reset();
  };
  const Dong = ({ ten, con, n, trang }) => <tr><td>{con ? <span className="thut">{ten}</span> : <b>{ten}</b>}</td><td className="so">{n[0]}</td><td className="so">{n[1]}</td><td>{trang && <a href={`${WEB}/${trang}`} target="_blank" rel="noopener">{trang}</a>}</td></tr>;
  return (
    <>
      <The ic="kho" ten="Chuyên mục và tiểu mục">
        <Bang cot={["Tên", { so: "Số bài" }, { so: "Đang công khai" }, "Trang trên web"]}>{Object.entries(MUC).flatMap(([k, m]) => [
          <Dong key={k} ten={m.ten} n={dem((a) => a.f.section === k)} trang={m.trang} />,
          ...m.tags.map((t) => <Dong key={k + t} con ten={t} n={dem((a) => a.f.section === k && a.f.tag === t)} />)])}</Bang>
        <p className="mo">Chỉ đếm bài viết trong CMS. Danh sách chuyên mục đi theo bố cục từng trang của web nên muốn thêm phải sửa mã web.</p>
      </The>
      <The ic="the" ten={`Hashtag (${hashtags.length})`}>
        {can("taxonomy:manage") && <form className="hang day" onSubmit={them}><O ten="Thêm hashtag" className="gian"><input name="name" maxLength="40" required /></O><button className="nut chinh" disabled={ban}>Thêm</button></form>}
        <ul className="ds-the">{hashtags.map((h) => { const n = dem((a) => a.f.tags.includes(h)); return <li key={h}>#{h} <small>{n[0]} bài</small>{can("taxonomy:manage") && !n[0] && <Nut nho ic="dong" disabled={ban} nhan={`Xóa hashtag ${h}`} onClick={() => lam(async () => ok(await sb.from("hashtags").delete().eq("name", h)), "Đã xóa hashtag.")} />}</li>; })}</ul>
        <p className="mo">Hashtag đang có bài dùng thì không xóa được.</p>
      </The>
    </>
  );
}

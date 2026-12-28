import { linkBai, MUC } from "../hang.js";
import { tachKhoi } from "../noi-dung.js";
import { cat, ngay } from "../tien-ich.js";

const Khoi = ({ b }) => {
  if (b.t === "img") return <figure><img src={b.src} alt={b.alt} />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>;
  if (b.t === "embed") return <figure><iframe src={b.src} title={b.cap || "Video"} loading="lazy" allowFullScreen />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>;
  if (b.t === "h") return <h2>{b.x}</h2>;
  if (b.t === "h3") return <h3>{b.x}</h3>;
  if (b.t === "ul") return <ul>{b.items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  if (b.t === "quote") return <blockquote><p>{b.x}</p>{b.who && <cite>{b.who}</cite>}</blockquote>;
  return <p>{b.x}</p>;
};

export default function XemTruoc({ f, slug }) {
  return (
    <div className="xem-truoc">
      <article>
        <span className="nhan">{f.tag || "Chưa chọn tiểu mục"}</span>
        <h1>{f.title || "Chưa có tiêu đề"}</h1>
        <p className="mo">{[f.author, ngay(Date.now())].filter(Boolean).join(" · ")}</p>
        <p className="sapo">{f.sapo}</p>
        {f.cover && <figure><img src={f.cover} alt={f.cover_alt} /></figure>}
        {tachKhoi(f.body).map((b, i) => <Khoi key={i} b={b} />)}
        {f.refs.length > 0 && <><h3>Nguồn tham khảo</h3><ul>{f.refs.map((r, i) => <li key={i}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.name || r.url}</a> : r.name}</li>)}</ul></>}
        {f.tags.length > 0 && <p className="mo">{f.tags.map((t) => "#" + t).join("  ")}</p>}
      </article>
      <h3>Trên Google có thể hiện như sau</h3>
      <div className="google"><small>banteen.io.vn › {MUC[f.section]?.ten || "…"}</small><b>{cat(f.seo_title || `${f.title} – Bản Teen`, 60)}</b><p>{cat(f.meta || f.sapo, 160) || "Chưa có mô tả, Google sẽ tự lấy một đoạn trong bài."}</p><small className="mo">{linkBai(slug)}</small></div>
    </div>
  );
}

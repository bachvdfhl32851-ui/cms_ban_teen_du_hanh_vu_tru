import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const TAGS = {
  radar: ["Giáo dục", "Giới trẻ", "Mạng xã hội", "Văn hóa"],
  "kham-pha": ["Khoa học"],
  "la-ban": ["Bản thân", "Gia đình & Xã hội", "Mạng & Nghề nghiệp"],
};
import "./admin.css";

const NAMES = { radar: "Radar 24/7", "kham-pha": "Trạm khám phá", "la-ban": "La bàn tuổi teen" };
const EMPTY = { section: "radar", tag: "", title: "", sapo: "", author: "", cover: "", body: "", published: false };
const slugify = (s) => s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const LINK = new URLSearchParams(location.hash.slice(1));
if (LINK.has("access_token") || LINK.has("error")) history.replaceState(null, "", location.pathname);
const INVITE = ["invite", "recovery"].includes(LINK.get("type")) ? LINK.get("access_token") : null;

function SetPassword({ token, onDone }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const password = f.get("password");
    if (password !== f.get("again")) return setMsg("Hai mật khẩu chưa giống nhau.");
    setBusy(true); setMsg("");
    try {
      const r = await fetch(`${URL_}/auth/v1/user`, { method: "PUT", headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.msg || d.message || r.status);
      }
      onDone();
    } catch (err) { setMsg(`Chưa đặt được mật khẩu: ${err.message}`); setBusy(false); }
  };
  return (
    <main className="login">
      <form onSubmit={submit}>
        <h1>Đặt mật khẩu</h1>
        <label>Mật khẩu mới<input name="password" type="password" autoComplete="new-password" minLength="8" required /></label>
        <label>Nhập lại mật khẩu<input name="again" type="password" autoComplete="new-password" minLength="8" required /></label>
        <button className="primary" disabled={busy}>{busy ? "Đang lưu…" : "Lưu mật khẩu"}</button>
        <p role="alert">{msg}</p>
      </form>
    </main>
  );
}

function Admin() {
  const [invite, setInvite] = useState(INVITE);
  const [token, setToken] = useState(sessionStorage.getItem("cms") || "");
  const [posts, setPosts] = useState([]);
  const [post, setPost] = useState(EMPTY);
  const [saved, setSaved] = useState(EMPTY);
  const [msg, setMsg] = useState(LINK.has("error") ? "Link đã hết hạn hoặc đã dùng. Hãy nhờ gửi lại lời mời." : "");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(false);
  const area = useRef(null);
  const dirty = JSON.stringify(post) !== JSON.stringify(saved);
  const set = (patch) => setPost((p) => ({ ...p, ...patch }));
  const logout = () => { sessionStorage.removeItem("cms"); setToken(""); };
  const api = async (path, opt = {}) => {
    const r = await fetch(URL_ + path, { ...opt, headers: { apikey: KEY, Authorization: `Bearer ${token || KEY}`, ...opt.headers } });
    const text = await r.text();
    if (r.status === 401) logout();
    if (!r.ok) throw new Error(text || r.status);
    return text ? JSON.parse(text) : null;
  };
  const run = async (fn) => {
    setBusy(true); setMsg("");
    try { await fn(); } catch (e) { setMsg("Lỗi: " + e.message); }
    setBusy(false);
  };
  const load = async () => setPosts(await api("/rest/v1/posts?order=created_at.desc"));
  useEffect(() => { if (token) run(load); }, [token]);
  const login = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    run(async () => {
      const d = await api("/auth/v1/token?grant_type=password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(f)) });
      sessionStorage.setItem("cms", d.access_token); setToken(d.access_token);
    });
  };
  const upload = (file, done) => file && run(async () => {
    if (!file.type.startsWith("image/")) throw new Error("Chỉ tải được file ảnh.");
    const name = `${Date.now()}.${file.name.split(".").pop().toLowerCase()}`;
    await api(`/storage/v1/object/media/${name}`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    done(`${URL_}/storage/v1/object/public/media/${name}`);
  });
  const open = (p) => {
    if (dirty && !window.confirm("Bỏ các thay đổi chưa lưu?")) return;
    setPost(p); setSaved(p); setPreview(false); setMsg(""); setEditing(true); scrollTo(0, 0);
  };
  const save = (published) => {
    const need = [["title", "tiêu đề"], ["tag", "chuyên mục"], ["cover", "ảnh bìa"], ["sapo", "tóm tắt"], ["body", "nội dung"]].filter(([k]) => !post[k].trim()).map(([, v]) => v);
    if (need.length) return setMsg(`Còn thiếu: ${need.join(", ")}.`);
    run(async () => {
      const { id, created_at, ...data } = { ...post, published };
      data.slug ||= `${slugify(post.title)}-${Date.now().toString(36)}`;
      const rows = await api(`/rest/v1/posts${id ? `?id=eq.${id}` : ""}`, { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(data) });
      if (!rows.length) throw new Error("Tài khoản này không có quyền lưu bài.");
      setPost(rows[0]); setSaved(rows[0]); await load();
      setMsg(published ? "Đã đăng lên web." : "Đã lưu nháp.");
    });
  };
  const remove = () => window.confirm(`Xóa hẳn bài “${post.title}”? Không khôi phục được.`) && run(async () => {
    await api(`/rest/v1/posts?id=eq.${post.id}`, { method: "DELETE" });
    setPost(EMPTY); setSaved(EMPTY); setEditing(false); await load(); setMsg("Đã xóa bài.");
  });
  const insert = (text) => {
    const at = area.current?.selectionStart ?? post.body.length;
    setPost((p) => ({ ...p, body: `${p.body.slice(0, at).trimEnd()}\n\n${text}\n\n${p.body.slice(at).trimStart()}`.trimStart() }));
    area.current?.focus();
  };
  useEffect(() => {
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); if (token && !busy) save(post.published); } };
    const leave = (e) => { if (dirty) e.preventDefault(); };
    addEventListener("keydown", key); addEventListener("beforeunload", leave);
    return () => { removeEventListener("keydown", key); removeEventListener("beforeunload", leave); };
  });

  if (!URL_ || !KEY) return <main className="login"><p>Chưa cấu hình Supabase. Xem file README.md.</p></main>;
  if (invite) return <SetPassword token={invite} onDone={() => { logout(); setInvite(null); setMsg("Đã đặt mật khẩu. Hãy đăng nhập."); }} />;
  if (!token) return (
    <main className="login">
      <form onSubmit={login}>
        <h1>Tòa soạn Bản Teen</h1>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
        <p role="alert">{msg}</p>
      </form>
    </main>
  );

  const count = { all: posts.length, live: posts.filter((p) => p.published).length };
  count.draft = count.all - count.live;
  const shown = posts.filter((p) => (filter === "all" || p.published === (filter === "live")) && p.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className={editing ? "app editing" : "app"}>
      {busy && <div className="progress" aria-hidden="true" />}
      {msg && !busy && <div key={msg} className={msg.startsWith("Đã") ? "toast" : "toast err"} aria-hidden="true">{msg}</div>}
      <aside>
        <header><b>Bản Teen</b><button onClick={() => { if (!dirty || window.confirm("Đăng xuất và bỏ thay đổi chưa lưu?")) logout(); }}>Đăng xuất</button></header>
        <button className="primary" disabled={busy} onClick={() => open({ ...EMPTY })}>Viết bài mới</button>
        <input type="search" placeholder="Tìm theo tiêu đề" aria-label="Tìm bài" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">{[["all", "Tất cả"], ["live", "Đã đăng"], ["draft", "Nháp"]].map(([k, v]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{v} {count[k]}</button>)}</div>
        <ul>{shown.map((p, i) => (
          <li key={p.id} style={{ "--i": Math.min(i, 10) }}><button disabled={busy} aria-current={post.id === p.id} onClick={() => open(p)}>
            <img src={p.cover} alt="" />
            <span><strong>{p.title}</strong><small className={p.published ? "live" : ""}>{p.published ? "Đã đăng" : "Nháp"}, {NAMES[p.section]}</small></span>
          </button></li>
        ))}</ul>
        {!shown.length && <p>{posts.length ? "Không có bài khớp." : "Chưa có bài nào. Hãy viết bài đầu tiên."}</p>}
      </aside>
      <main>
        <div className="bar">
          <button className="back" onClick={() => setEditing(false)}>Danh sách</button>
          <span role="status">{busy ? "Đang xử lý…" : msg || (dirty ? "Chưa lưu" : post.id ? "Đã lưu" : "Bài mới")}</span>
          {post.id && <button className="danger" disabled={busy} onClick={remove}>Xóa</button>}
          <button disabled={busy} onClick={() => save(false)}>{post.published ? "Gỡ về nháp" : "Lưu nháp"}</button>
          <button className="primary" disabled={busy} onClick={() => save(true)}>{post.published ? "Cập nhật" : "Đăng bài"}</button>
        </div>
        <div className="work" key={post.id || "new"}>
          <section className="paper">
            <div className="seg"><button aria-pressed={!preview} onClick={() => setPreview(false)}>Viết</button><button aria-pressed={preview} onClick={() => setPreview(true)}>Xem trước</button></div>
            {preview ? <Preview post={post} /> : <>
              <textarea className="title" rows="2" placeholder="Tiêu đề bài viết" aria-label="Tiêu đề" value={post.title} onChange={(e) => set({ title: e.target.value })} />
              <textarea rows="3" placeholder="Tóm tắt 1–2 câu để mời bạn đọc" aria-label="Tóm tắt" value={post.sapo} onChange={(e) => set({ sapo: e.target.value })} />
              <div className="tools">
                <button onClick={() => insert("## Tiêu đề phụ")}>Tiêu đề phụ</button>
                <button onClick={() => insert("- Ý thứ nhất\n- Ý thứ hai")}>Gạch đầu dòng</button>
                <label className="btn">Chèn ảnh<input type="file" accept="image/*" disabled={busy} onChange={(e) => { upload(e.target.files[0], (u) => insert(`![Chú thích ảnh](${u})`)); e.target.value = ""; }} /></label>
              </div>
              <textarea ref={area} className="body" placeholder="Viết nội dung. Cách đoạn bằng một dòng trống." aria-label="Nội dung" value={post.body} onChange={(e) => set({ body: e.target.value })} />
              <small>{post.body.split(/\s+/).filter(Boolean).length} từ</small>
            </>}
          </section>
          <section className="meta">
            <label>Mục<select value={post.section} onChange={(e) => set({ section: e.target.value, tag: "" })}>{Object.entries(NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Chuyên mục<select value={post.tag} onChange={(e) => set({ tag: e.target.value })}><option value="">Chọn chuyên mục</option>{[...new Set([...TAGS[post.section], post.tag])].filter(Boolean).map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Tác giả<input value={post.author || ""} onChange={(e) => set({ author: e.target.value })} /></label>
            <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) upload(e.dataTransfer.files[0], (cover) => set({ cover })); }}>
              {post.cover ? <img src={post.cover} alt="Ảnh bìa" /> : <span>Kéo ảnh bìa vào đây hoặc bấm để chọn</span>}
              <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload(e.target.files[0], (cover) => set({ cover }))} />
            </label>
          </section>
        </div>
      </main>
    </div>
  );
}

function Preview({ post }) {
  return (
    <article>
      <h1>{post.title || "Chưa có tiêu đề"}</h1>
      <p><strong>{post.sapo}</strong></p>
      {post.cover && <img src={post.cover} alt="" />}
      {post.body.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).map((s, i) => {
        const img = s.match(/^!\[(.*)\]\((\S+)\)$/);
        if (img) return <figure key={i}><img src={img[2]} alt={img[1]} /><figcaption>{img[1]}</figcaption></figure>;
        if (s.startsWith("## ")) return <h2 key={i}>{s.slice(3)}</h2>;
        if (s.startsWith("- ")) return <ul key={i}>{s.split("\n").map((l, j) => <li key={j}>{l.replace(/^- /, "")}</li>)}</ul>;
        return <p key={i}>{s}</p>;
      })}
    </article>
  );
}
createRoot(document.getElementById("root")).render(<Admin />);

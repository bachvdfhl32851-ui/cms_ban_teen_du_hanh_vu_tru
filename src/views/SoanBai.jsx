import { useEffect, useMemo, useRef, useState } from "react";
import { goi, sb } from "../api.js";
import { diem } from "../diem.js";
import { BUOC, linkBai, MUC, NGUON_ST, TEN_BUOC } from "../hang.js";
import { useCms, useThaoTac } from "../kho-du-lieu.jsx";
import { maYoutube } from "../noi-dung.js";
import { boDau, demTu, laUrl, ngayGio, SLUG, slugify } from "../tien-ich.js";
import { Bao, bao, Dem, hoi, Ic, LinkNut, MoWeb, NhanBuoc, NhanPub, Nut, O, The, Trong } from "../ui.jsx";
import BanKenh from "./BanKenh.jsx";
import { ChonAnh, NutTai } from "./Media.jsx";
import XemTruoc from "./XemTruoc.jsx";

export default function SoanBai({ con }) {
  const a = useCms().theoId(con);
  return a ? <Bai key={a.id} a={a} /> : <Trong><p>Không tìm thấy bài này, có thể bài đã bị xóa.</p><LinkNut href="#/kho">Về Kho nội dung</LinkNut></Trong>;
}

/* Phần đang viết được giữ trên máy sau mỗi lần gõ, để mất mạng, hết phiên hay lỡ đóng tab cũng không mất bài. */
function useNhap(khoa) {
  const [nhap, setNhap] = useState(() => { try { return JSON.parse(localStorage.getItem(khoa)); } catch { return null; } });
  useEffect(() => { try { nhap ? localStorage.setItem(khoa, JSON.stringify(nhap)) : localStorage.removeItem(khoa); } catch { /* trình duyệt chặn bộ nhớ: vẫn soạn và lưu lên hệ thống bình thường */ } }, [khoa, nhap]);
  return [nhap, setNhap];
}

function Bai({ a }) {
  const cms = useCms(), tt = useThaoTac();
  const { can, lam, ban, nguoi, members, hashtags, toi, suaDuoc, chuyenDuoc } = cms;
  const [nhap, setNhap] = useNhap(`cms-nhap-${toi.user_id}-${a.id}`);
  const [coSan] = useState(!!nhap), [xem, setXem] = useState(false), [chon, setChon] = useState(null);
  const f = nhap?.f || a.f, slug = nhap?.slug ?? a.slug;
  const sua = !!a.work && suaDuoc(a) && a.stage !== "approval" && a.pub !== "archived";
  const lech = sua && nhap && nhap.rev !== a.rev;
  const dat = (patch, slugMoi) => setNhap((n) => ({ rev: n?.rev ?? a.rev, slug: slugMoi ?? n?.slug ?? a.slug, f: { ...(n?.f || a.f), ...patch } }));
  const o = (k) => ({ value: f[k], onChange: (e) => dat({ [k]: e.target.value }) });
  const doiTen = (title) => dat({ title }, !a.live && slug === slugify(f.title) ? slugify(title) : undefined);
  const cham = useMemo(() => diem(f, slug), [f, slug]);

  const luu = async (im) => {
    if (!nhap) return true;
    if (!f.title.trim()) return bao("Tiêu đề không được để trống.", true), false;
    if (!a.live && !SLUG.test(slug)) return bao("Đường dẫn chỉ gồm chữ thường không dấu, số và gạch ngang.", true), false;
    if (f.refs.some((r) => r.url && !laUrl(r.url))) return bao("Link nguồn phải bắt đầu bằng http:// hoặc https://", true), false;
    const gui = nhap, data = { ...f, refs: f.refs.filter((r) => r.name.trim() || r.url.trim()) };
    const rev = await lam(() => goi("article_save", { p_id: a.id, p_rev: gui.rev, p_slug: slug, p_data: data }), im ? "" : "Đã lưu.");
    if (rev === false) return false;
    setNhap((n) => (n === gui ? null : { ...n, rev }));   // gõ tiếp trong lúc đang lưu thì giữ phần mới gõ
    return true;
  };
  /* Lưu phần đang viết rồi mới chạy thao tác quy trình */
  const roi = (viec) => async () => { if (!sua || (await luu(true))) await viec(); };
  const luuRef = useRef(luu); luuRef.current = luu;
  useEffect(() => { const phim = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); luuRef.current(); } }; addEventListener("keydown", phim); return () => removeEventListener("keydown", phim); }, []);

  const than = useRef(null);
  const chen = (chu) => {
    const el = than.current, at = el?.selectionStart ?? f.body.length, truoc = f.body.slice(0, at).trimEnd(), sau = f.body.slice(at).trimStart();
    dat({ body: [truoc, chu, sau].filter(Boolean).join("\n\n") });
    requestAnimationFrame(() => { const vt = (truoc ? truoc.length + 2 : 0) + chu.length; el?.focus(); el?.setSelectionRange(vt, vt); });
  };
  const chenVideo = async () => { const u = await hoi({ tieuDe: "Chèn video YouTube", nut: "Chèn", nhap: { ten: "Link video", type: "url" } }); if (!u) return; maYoutube(u) ? chen(`@[Chú thích video](${u})`) : bao("Link này không phải video YouTube.", true); };
  const lienQuan = cms.bai.filter((x) => x.id !== a.id && (x.tt === "published" || f.related.includes(x.slug)));
  const goiY = () => {
    const cung = (x) => x.f.tags.filter((t) => f.tags.includes(t)).length * 3 + (x.f.section === f.section) + (x.f.tag === f.tag);
    const ds = lienQuan.filter((x) => cung(x) > 0).sort((x, y) => cung(y) - cung(x)).slice(0, 3).map((x) => x.slug);
    ds.length ? dat({ related: ds }) : bao("Chưa có bài nào cùng hashtag hoặc chuyên mục.", true);
  };
  const doiNguon = (i, patch) => dat({ refs: f.refs.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  return (
    <>
      <div className="dau-bai"><LinkNut nho ic="trai" href="#/kho">Kho nội dung</LinkNut><NhanPub tt={a.tt} />{a.stage && <NhanBuoc a={a} />}{a.tt === "published" && <MoWeb href={linkBai(a.slug)} />}</div>
      {coSan && nhap && !lech && sua && <Bao mau="cam" nut={<Nut nho onClick={() => setNhap(null)}>Bỏ phần chưa lưu</Nut>}>Đã khôi phục phần bạn viết dở lần trước, phần này chưa lưu lên hệ thống.</Bao>}
      {lech && <Bao mau="do" ic="chuy" nut={<><Nut nho onClick={() => setNhap({ ...nhap, rev: a.rev })}>Giữ bản của tôi</Nut><Nut nho onClick={() => setNhap(null)}>Dùng bản mới trên hệ thống</Nut></>}>Có người vừa thay đổi bài này trong lúc bạn đang viết. Giữ bản của bạn thì khi lưu sẽ thay nội dung của họ (vẫn xem lại được trong Lịch sử).</Bao>}
      {!a.work && a.tt !== "archived" && suaDuoc(a) && <Bao nut={<Nut nho kieu="chinh" ic="sua" disabled={ban} onClick={() => lam(() => goi("article_start_update", { p_id: a.id }), "Đã tạo bản sửa. Bản trên web giữ nguyên.")}>Tạo bản sửa</Nut>}>Đây là bản {a.tt === "published" ? "đang có trên web" : "gần nhất đã duyệt"}. Muốn sửa thì tạo bản sửa: web giữ nguyên cho tới khi bản sửa được duyệt.</Bao>}
      {a.work && a.live && <Bao>Đây là bản sửa. Bài trên web chưa thay đổi cho tới khi bản này được duyệt.</Bao>}
      {a.stage === "approval" && <Bao mau="cam" ic="khoa">Bài đang chờ duyệt nên nội dung bị khóa. Người duyệt có thể trả lại để sửa.</Bao>}
      {a.work && a.stage !== "approval" && !sua && <Bao mau="cam" ic="khoa">{!can("draft:write") ? "Vai trò của bạn chỉ xem được bài." : a.pub === "archived" ? "Bài đang lưu trữ, cần khôi phục trước khi sửa." : `Bài đang giao cho ${nguoi(a.assignee)}.`}</Bao>}
      {a.rejected && <Bao mau="do" ic="chuy">Bài bị từ chối: {a.rejected}</Bao>}

      <div className="soan">
        <div className="soan-chinh">
          <The>
            <div className="tab" role="tablist"><button type="button" role="tab" aria-selected={!xem} onClick={() => setXem(false)}>Viết</button><button type="button" role="tab" aria-selected={xem} onClick={() => setXem(true)}>Xem trước</button></div>
            {xem ? <XemTruoc f={f} slug={slug} /> : (
              <fieldset className="cot-form" disabled={!sua}>
                <O ten="Tiêu đề" dem={<Dem n={f.title.length} max={90} />}><textarea className="to" rows="2" maxLength="200" value={f.title} onChange={(e) => doiTen(e.target.value.replace(/\n/g, " "))} /></O>
                <O ten="Đường dẫn" goi={a.live ? "Bài đã từng duyệt đăng nên đường dẫn được giữ nguyên." : "Tự tạo từ tiêu đề."}><input value={slug} readOnly={!!a.live} maxLength="90" spellCheck="false" onChange={(e) => dat({}, e.target.value)} /></O>
                <div className="hai"><O ten="Chuyên mục"><select value={f.section} onChange={(e) => dat({ section: e.target.value, tag: "" })}><option value="">Chọn chuyên mục</option>{Object.entries(MUC).map(([k, m]) => <option key={k} value={k}>{m.ten}</option>)}</select></O>
                  <O ten="Tiểu mục"><select {...o("tag")}><option value="">Chọn tiểu mục</option>{[...new Set([...(MUC[f.section]?.tags || []), f.tag])].filter(Boolean).map((t) => <option key={t}>{t}</option>)}</select></O></div>
                <O ten="Tóm tắt" dem={<Dem n={f.sapo.length} max={300} />}><textarea rows="3" maxLength="600" placeholder="1–2 câu mời bạn đọc" {...o("sapo")} /></O>
                <div className="o"><span className="ten"><label htmlFor="than-bai">Nội dung</label><small className="dem">{demTu(f.body)} chữ</small></span>
                  <div className="cong-cu"><Nut nho onClick={() => chen("## Tiêu đề phụ")}>Tiêu đề</Nut><Nut nho onClick={() => chen("### Tiêu đề nhỏ")}>Tiêu đề nhỏ</Nut><Nut nho onClick={() => chen("- Ý thứ nhất\n- Ý thứ hai")}>Gạch đầu dòng</Nut><Nut nho onClick={() => chen("> Câu trích dẫn\n> — Người nói")}>Trích dẫn</Nut>
                    <Nut nho onClick={() => setChon("than")}>Ảnh trong kho</Nut><NutTai disabled={!sua} khiXong={(u) => chen(`![Chú thích ảnh](${u})`)}>Tải ảnh lên</NutTai><Nut nho onClick={chenVideo}>Video YouTube</Nut></div>
                  <textarea id="than-bai" ref={than} className="than" rows="18" placeholder="Viết nội dung. Cách đoạn bằng một dòng trống." {...o("body")} /></div>
                <div className="o"><span className="ten">Ảnh bìa</span><div className="bia">{f.cover ? <img src={f.cover} alt={f.cover_alt} /> : <span>Chưa có ảnh</span>}
                  <div><div className="hang"><NutTai disabled={!sua} khiXong={(cover) => dat({ cover })} /><Nut nho onClick={() => setChon("bia")}>Chọn trong kho</Nut>{f.cover && <Nut nho onClick={() => dat({ cover: "" })}>Bỏ ảnh</Nut>}</div>
                    <O ten="Mô tả ảnh" goi="Cho người dùng trình đọc màn hình và Google."><input maxLength="200" {...o("cover_alt")} /></O></div></div></div>
                <div className="hai"><O ten="Tác giả"><input maxLength="120" {...o("author")} /></O><O ten="Người kiểm tra"><select {...o("reviewer")}><option value="">Chưa có</option>{members.filter((m) => m.role).map((m) => <option key={m.user_id} value={m.user_id}>{m.name || m.email}</option>)}</select></O></div>
                <ChonThe ds={hashtags} chon={f.tags} dat={(tags) => dat({ tags })} />
                <div className="o"><span className="ten">Bài liên quan (tối đa 3)</span>
                  {[0, 1, 2].map((i) => (i <= f.related.length && <select key={i} aria-label={`Bài liên quan ${i + 1}`} value={f.related[i] || ""} onChange={(e) => { const r = [...f.related]; e.target.value ? (r[i] = e.target.value) : r.splice(i, 1); dat({ related: [...new Set(r)] }); }}><option value="">{lienQuan.length ? "Chọn bài" : "Chưa có bài nào khác đang công khai"}</option>{lienQuan.map((x) => <option key={x.id} value={x.slug}>{x.f.title}</option>)}</select>))}
                  {lienQuan.length > 0 && <div><Nut nho ic="the" onClick={goiY}>Gợi ý theo hashtag và chuyên mục</Nut></div>}</div>
                <h3>SEO</h3>
                <O ten="Tiêu đề SEO" dem={<Dem n={f.seo_title.length} max={60} />} goi="Để trống thì dùng tiêu đề bài."><input maxLength="120" {...o("seo_title")} /></O>
                <O ten="Mô tả SEO" dem={<Dem n={f.meta.length} max={160} min={50} />} goi="50–160 ký tự, hiện dưới tiêu đề trên Google."><textarea rows="2" maxLength="400" {...o("meta")} /></O>
                <h3>Nguồn tham khảo</h3>
                {f.refs.map((r, i) => (
                  <div key={i} className="nguon"><input placeholder="Tên bài, cơ quan…" aria-label={`Tên nguồn ${i + 1}`} maxLength="200" value={r.name} onChange={(e) => doiNguon(i, { name: e.target.value })} /><input placeholder="https://…" type="url" aria-label={`Link nguồn ${i + 1}`} maxLength="500" value={r.url} onChange={(e) => doiNguon(i, { url: e.target.value })} />
                    <input type="date" aria-label={`Ngày kiểm tra nguồn ${i + 1}`} value={r.date} onChange={(e) => doiNguon(i, { date: e.target.value })} /><select aria-label={`Trạng thái nguồn ${i + 1}`} value={r.status} onChange={(e) => doiNguon(i, { status: e.target.value })}>{Object.entries(NGUON_ST).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Nut nho ic="xoa" nhan={`Bỏ nguồn ${i + 1}`} onClick={() => dat({ refs: f.refs.filter((_, j) => j !== i) })} /></div>
                ))}
                <div><Nut nho ic="them" onClick={() => dat({ refs: [...f.refs, { name: "", url: "", date: "", status: "new" }] })}>Thêm nguồn</Nut></div>
                <O ten="Ghi chú nội bộ" goi="Chỉ tòa soạn thấy."><textarea rows="2" maxLength="600" {...o("note")} /></O>
              </fieldset>
            )}
            {a.work && <div className="chan-form">{sua && <Nut kieu="chinh" ic="dat" disabled={ban || !nhap || lech} onClick={() => luu()}>Lưu</Nut>}
              <span className="mo" role="status">{!sua ? "Chỉ xem" : ban ? "Đang lưu…" : nhap ? "Chưa lưu lên hệ thống, đã giữ tạm trên máy này" : "Đã lưu"}</span>
              {sua && a.live && <Nut nho kieu="do" disabled={ban} onClick={async () => { if (await hoi({ tieuDe: "Hủy bản sửa", noiDung: "Bỏ bản sửa này? Bài trên web giữ nguyên.", nut: "Hủy bản sửa", nguyHiem: true })) { if ((await lam(() => goi("article_discard", { p_id: a.id }), "Đã hủy bản sửa.")) !== false) setNhap(null); } }}>Hủy bản sửa</Nut>}
              {sua && a.pub === "never" && <Nut nho kieu="do" ic="xoa" disabled={ban} onClick={async () => { if (await hoi({ tieuDe: "Xóa bản nháp", noiDung: "Xóa hẳn bản nháp này cùng lịch sử và nhận xét? Không khôi phục được.", nut: "Xóa", nguyHiem: true })) { if ((await lam(() => goi("article_delete", { p_id: a.id }), "Đã xóa bản nháp.")) !== false) { localStorage.removeItem(`cms-nhap-${toi.user_id}-${a.id}`); location.hash = "#/kho"; } } }}>Xóa nháp</Nut>}</div>}
          </The>
          <The ic="gui" ten="Bản cho mạng xã hội"><BanKenh a={a} /></The>
        </div>

        <aside className="soan-ben" aria-label="Quy trình và chất lượng">
          <QuyTrinh {...{ a, tt, roi, chuyenDuoc, can, ban, suaDuoc, members, lam }} />
          <The ic="dat" ten="Độ hoàn thiện"><div className="vong-diem"><span style={{ "--p": cham.diem }}><b>{cham.diem}</b></span><p>Đạt {cham.muc.filter((m) => m.dat).length}/{cham.muc.length} mục</p></div>
            <ul className="kiem">{cham.muc.map((m) => <li key={m.ten} className={m.dat ? "dat" : ""}><Ic ten={m.dat ? "dat" : "dong"} /><span>{m.ten}{m.ct && ` (${m.ct})`}<span className="an">{m.dat ? ": đạt" : ": chưa đạt"}</span></span></li>)}</ul></The>
          <NhanXet a={a} />
          <LichSu a={a} khoiPhuc={sua || (!a.work && suaDuoc(a) && a.pub !== "archived")} xong={() => setNhap(null)} />
        </aside>
      </div>
      {chon && <ChonAnh dong={() => setChon(null)} khiChon={(u) => (chon === "bia" ? dat({ cover: u }) : chen(`![Chú thích ảnh](${u})`))} />}
    </>
  );
}

function ChonThe({ ds, chon, dat }) {
  const [q, setQ] = useState("");
  const hop = [...new Set([...chon, ...ds])].filter((t) => chon.includes(t) || !q || boDau(t).includes(boDau(q)));
  return (
    <div className="o"><span className="ten">Hashtag<small className="dem">{chon.length}/12</small></span>
      {ds.length > 12 && <input type="search" placeholder="Lọc hashtag" aria-label="Lọc hashtag" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />}
      <div className="the-chon">{hop.map((t) => { const co = chon.includes(t); return <button key={t} type="button" aria-pressed={co} disabled={!co && chon.length >= 12} onClick={() => dat(co ? chon.filter((x) => x !== t) : [...chon, t])}>#{t}</button>; })}</div></div>
  );
}

function QuyTrinh({ a, tt, roi, chuyenDuoc, can, ban, suaDuoc, members, lam }) {
  const buoc = BUOC.findIndex(([k]) => k === a.stage), dang = can("content:publish"), duyet = can("content:approve");
  const B = ({ ic, kieu, viec, children }) => <Nut ic={ic} kieu={kieu} disabled={ban} onClick={viec}>{children}</Nut>;
  const Di = ({ to, ic = "phai", kieu, children }) => chuyenDuoc(a, to) && <B ic={ic} kieu={kieu} viec={roi(() => tt.chuyen(a, to, `Đã chuyển sang “${TEN_BUOC[to]}”.`))}>{children}</B>;
  return (
    <The ic="cot" ten="Quy trình">
      <O ten="Người được giao"><select value={a.assignee || ""} disabled={ban || !suaDuoc(a)} onChange={(e) => lam(() => goi("article_assign", { p_id: a.id, p_user: e.target.value || null }), "Đã giao bài.")}><option value="">Chưa giao</option>{members.filter((m) => m.role).map((m) => <option key={m.user_id} value={m.user_id}>{m.name || m.email}</option>)}</select></O>
      <ol className="buoc">{[...BUOC.map((b) => b[1]), "Đăng lên web"].map((t, i) => <li key={t} className={!a.stage ? (a.live ? "xong" : "") : i < buoc ? "xong" : i === buoc ? "dang" : ""} aria-current={i === buoc ? "step" : undefined}>{t}</li>)}</ol>
      {a.dangLuc && <p className="mo">{a.tt === "scheduled" ? "Sẽ đăng" : "Đăng lần đầu"} {ngayGio(a.dangLuc)}{a.suaLuc && <><br />Sửa gần nhất {ngayGio(a.suaLuc)}</>}</p>}
      <div className="nut-doc">
        {a.stage === "draft" && <><Di to="editing" kieu="chinh">Bắt đầu biên tập</Di><Di to="review">Gửi kiểm tra nguồn & SEO</Di></>}
        {a.stage === "editing" && <><Di to="review" kieu="chinh">Gửi kiểm tra nguồn & SEO</Di><Di to="draft" ic="trai">Đưa về bản nháp</Di></>}
        {a.stage === "review" && <><Di to="approval" ic="dat" kieu="chinh">Đạt, gửi duyệt</Di><Di to="editing" ic="trai">Trả về biên tập</Di></>}
        {a.stage === "approval" && duyet && <>{dang && <B ic="gui" kieu="chinh" viec={() => tt.duyet(a)}>Duyệt & đăng</B>}{dang && a.tt !== "published" && <B ic="lich" viec={() => tt.hen(a)}>Duyệt & hẹn giờ</B>}<B ic="trai" viec={() => tt.traLai(a)}>Trả lại kèm nhận xét</B><B kieu="do" viec={() => tt.tuChoi(a)}>Từ chối</B></>}
        {a.stage === "approval" && !duyet && <p className="mo">Đang chờ người có quyền duyệt.</p>}
        {a.tt === "scheduled" && dang && <><B ic="gui" viec={() => tt.dangNgay(a)}>Đăng ngay</B><B ic="lich" viec={() => tt.doiLich(a)}>Đổi giờ đăng</B><B kieu="do" viec={() => tt.huyLich(a)}>Hủy lịch</B></>}
        {a.tt === "published" && dang && <><B ic="ghim" viec={() => tt.ghim(a)}>{a.ghim ? "Bỏ ghim" : "Ghim lên đầu chuyên mục"}</B><B kieu="do" viec={() => tt.go(a)}>Gỡ khỏi web</B></>}
        {a.tt === "unpublished" && dang && !a.stage && <B ic="gui" kieu="chinh" viec={() => tt.dangLai(a)}>Đăng lại</B>}
        {["published", "unpublished"].includes(a.tt) && can("content:archive") && <B ic="cat" viec={() => tt.luuTru(a)}>Lưu trữ</B>}
        {a.tt === "archived" && can("content:archive") && <B ic="vong" kieu="chinh" viec={() => tt.khoiPhuc(a)}>Khôi phục từ lưu trữ</B>}
      </div>
    </The>
  );
}

function useDong(bang, a) {
  const [ds, setDs] = useState(null), [lan, setLan] = useState(0);
  useEffect(() => { let con = true; sb.from(bang).select("*").eq("article_id", a.id).order("id", { ascending: false }).limit(100).then(({ data }) => con && setDs(data || [])); return () => { con = false; }; }, [bang, a.id, a.rev, lan]);
  return [ds, () => setLan((n) => n + 1)];
}

function NhanXet({ a }) {
  const { nguoi, can, lam, ban } = useCms(), [ds, tai] = useDong("article_notes", a);
  const them = async (e) => { e.preventDefault(); const o = e.target; if ((await lam(() => goi("article_note", { p_id: a.id, p_body: new FormData(o).get("body") }), "Đã thêm nhận xét.")) !== false) { o.reset(); tai(); } };
  return (
    <The ic="noi" ten="Nhận xét">
      {ds?.length > 0 && <ul className="nhan-xet">{ds.map((n) => <li key={n.id}><b>{nguoi(n.who) || "Đã rời nhóm"}</b> <small>{ngayGio(n.at)}</small><p>{n.body}</p></li>)}</ul>}
      {can("draft:write", "source:review", "content:approve") && <form onSubmit={them} className="cot-form"><textarea name="body" rows="2" maxLength="1000" placeholder="Viết cho người biên tập" aria-label="Nhận xét mới" required /><div><button className="nut nho" disabled={ban}>Gửi nhận xét</button></div></form>}
    </The>
  );
}

function LichSu({ a, khoiPhuc, xong }) {
  const { nguoi, lam, ban } = useCms(), [ds] = useDong("article_history", a);
  const lui = async (h) => { if (await hoi({ tieuDe: "Khôi phục phiên bản", noiDung: `Chép nội dung lúc ${ngayGio(h.at)} vào bản đang soạn? Phần đang viết chưa lưu sẽ bị thay. Bài trên web không đổi.`, nut: "Khôi phục" })) { if ((await lam(() => goi("article_restore", { p_id: a.id, p_history: h.id }), "Đã khôi phục vào bản nháp.")) !== false) xong(); } };
  return (
    <The ic="vong" ten="Lịch sử">
      <ul className="lich-su">{ds?.map((h, i) => <li key={h.id}><span>{h.what}</span><small>{[nguoi(h.who), ngayGio(h.at)].filter(Boolean).join(" · ")}</small>{h.snap && i > 0 && khoiPhuc && <Nut nho disabled={ban} onClick={() => lui(h)}>Khôi phục</Nut>}</li>)}</ul>
    </The>
  );
}

/* Dữ liệu dùng chung cho mọi mục, và các thao tác trên bài. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { goi, loi, taiDuLieu } from "./api.js";
import { bao, hoi } from "./ui.jsx";
import { cat, gioToi, oNhap } from "./tien-ich.js";
import { diem } from "./diem.js";

export const RONG = { title: "", sapo: "", body: "", section: "", tag: "", cover: "", cover_alt: "", author: "", reviewer: "", tags: [], related: [], seo_title: "", meta: "", refs: [], note: "" };
const Ctx = createContext(null);
export const useCms = () => useContext(Ctx);

function gopBai(a, posts) {
  const p = posts.get(a.post_id), f = { ...RONG, ...(a.work || a.live) };
  const tt = a.pub !== "live" ? a.pub : new Date(p?.publish_at) > Date.now() ? "scheduled" : "published";
  return { ...a, f, tt, dangLuc: a.pub === "never" ? null : p?.publish_at, suaLuc: p?.updated_at, ghim: !!p?.pinned, diem: diem(f, a.slug).diem };
}

export function CmsProvider({ uid, children, khiCho }) {
  const [d, setD] = useState(null), [hong, setHong] = useState(""), [ban, setBan] = useState(false), [phut, setPhut] = useState(0);
  const lan = useRef(0), dangLam = useRef(false);
  const tai = useCallback(async () => {
    const x = await taiDuLieu(); lan.current = Date.now(); setHong(""); setD(x);
  }, []);
  useEffect(() => {
    tai().catch((e) => setHong(loi(e)));
    /* quay lại tab sau hơn một phút thì lấy dữ liệu mới của người khác */
    const thay = () => document.visibilityState === "visible" && Date.now() - lan.current > 6e4 && tai().catch(() => {});
    const t = setInterval(() => setPhut((n) => n + 1), 3e4);   // để bài hẹn giờ tự chuyển sang “Đang công khai”
    document.addEventListener("visibilitychange", thay);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", thay); };
  }, [tai]);

  /* Chạy một thao tác, tải lại dữ liệu, báo kết quả. Trả về false nếu lỗi. */
  const lam = useCallback(async (fn, xong) => {
    if (dangLam.current) return false;
    dangLam.current = true; setBan(true);
    try { const r = await fn(); await tai(); if (xong) bao(xong); return r ?? true; }
    catch (e) { bao(loi(e), true); tai().catch(() => {}); return false; }
    finally { dangLam.current = false; setBan(false); }
  }, [tai]);

  const cms = useMemo(() => {
    if (!d) return null;
    const toi = d.members.find((m) => m.user_id === uid) || { user_id: uid, email: "", name: "", role: null };
    const quyen = new Set(d.perms.filter((r) => r.role === toi.role).map((r) => r.perm));
    const can = (...p) => p.some((x) => quyen.has(x));
    const posts = new Map(d.posts.map((p) => [p.id, p]));
    const bai = d.articles.map((a) => gopBai(a, posts)).sort((x, y) => y.updated_at.localeCompare(x.updated_at));
    const nguoi = (id) => { const m = d.members.find((x) => x.user_id === id); return m ? m.name || m.email : ""; };
    const suaDuoc = (a) => can("draft:write") && (!a.assignee || a.assignee === uid || can("content:edit_any"));
    const chuyenDuoc = (a, to) => {
      if (!a.stage || a.stage === to) return false;
      if (to === "approval") return a.stage === "review" && can("source:review");
      if (a.stage === "approval") return can("content:approve");
      return suaDuoc(a) || (a.stage === "review" && can("source:review"));
    };
    return { ...d, toi, can, bai, nguoi, suaDuoc, chuyenDuoc, theoId: (id) => bai.find((a) => a.id === Number(id)) };
  }, [d, uid, phut]);

  if (!cms) return khiCho(hong, () => { setHong(""); tai().catch((e) => setHong(loi(e))); });
  return <Ctx.Provider value={{ ...cms, lam, ban, tai }}>{children}</Ctx.Provider>;
}

/* Những việc cần để mắt tới */
export function canChuY(bai, thangCu, uid) {
  const han = new Date(); han.setMonth(han.getMonth() - thangCu);
  const web = (a) => a.tt === "published" || a.tt === "scheduled";
  return {
    recheck: bai.filter((a) => a.f.refs.some((r) => r.status === "recheck" || r.status === "broken")),
    stale: bai.filter((a) => a.tt === "published" && Math.max(new Date(a.dangLuc), new Date(a.suaLuc || 0)) < han),
    nodate: bai.filter((a) => web(a) && (!a.f.refs.length || a.f.refs.some((r) => !r.date))),
    mine: bai.filter((a) => a.assignee === uid && (a.work || a.tt === "published")),
  };
}

export function useThaoTac() {
  const { lam } = useCms();
  const ten = (a) => `“${cat(a.f.title, 80)}”`;
  const chonGio = async (tieuDe, value) => {
    const v = await hoi({ tieuDe, nut: "Hẹn giờ", nhap: { ten: "Ngày giờ đăng", type: "datetime-local", value: oNhap(value && new Date(value) > Date.now() ? value : gioToi()) } });
    if (!v) return null;
    if (new Date(v) <= Date.now()) { bao("Thời điểm hẹn phải ở tương lai.", true); return null; }
    return new Date(v).toISOString();
  };
  const xacNhan = (tieuDe, noiDung, nut, nguyHiem) => hoi({ tieuDe, noiDung, nut, nguyHiem });
  const id = (a) => ({ p_id: a.id });
  return {
    chuyen: (a, to, xong) => lam(() => goi("article_move", { ...id(a), p_to: to }), xong),
    duyet: async (a) => (await xacNhan("Duyệt và đăng", `Đăng ngay ${ten(a)} lên banteen.io.vn?${a.tt === "published" ? " Bản sửa sẽ thay bản đang có trên web, đường dẫn giữ nguyên." : ""}`, "Đăng lên web")) && lam(() => goi("article_approve", { ...id(a), p_at: null }), "Đã đăng lên web."),
    hen: async (a) => { const t = await chonGio("Duyệt và hẹn giờ"); return t && lam(() => goi("article_approve", { ...id(a), p_at: t }), "Đã duyệt và hẹn giờ đăng."); },
    traLai: async (a) => { const m = await hoi({ tieuDe: "Trả lại cho người viết", nut: "Trả lại", nhap: { ten: "Cần sửa gì?" } }); return m && lam(() => goi("article_send_back", { ...id(a), p_msg: m, p_reject: false }), "Đã trả lại về “Đang biên tập”."); },
    tuChoi: async (a) => { const m = await hoi({ tieuDe: "Từ chối bài", nut: "Từ chối", nguyHiem: true, nhap: { ten: "Lý do từ chối" } }); return m && lam(() => goi("article_send_back", { ...id(a), p_msg: m, p_reject: true }), "Đã từ chối, bài về “Bản nháp”."); },
    dangNgay: async (a) => (await xacNhan("Đăng ngay", `Đăng ${ten(a)} bây giờ, không chờ tới giờ hẹn?`, "Đăng ngay")) && lam(() => goi("article_schedule", { ...id(a), p_at: null }), "Đã đăng lên web."),
    doiLich: async (a) => { const t = await chonGio("Đổi giờ đăng", a.dangLuc); return t && lam(() => goi("article_schedule", { ...id(a), p_at: t }), "Đã đổi giờ đăng."); },
    huyLich: async (a) => (await xacNhan("Hủy lịch", `Hủy giờ đăng của ${ten(a)}?`, "Hủy lịch", true)) && lam(() => goi("article_unschedule", id(a)), "Đã hủy lịch."),
    go: async (a) => (await xacNhan("Gỡ khỏi web", `Độc giả sẽ không mở được ${ten(a)} nữa. Có thể đăng lại sau, đường dẫn giữ nguyên.`, "Gỡ bài", true)) && lam(() => goi("article_set_pub", { ...id(a), p_to: "unpublished" }), "Đã gỡ bài khỏi web."),
    dangLai: async (a) => (await xacNhan("Đăng lại", `Đưa ${ten(a)} trở lại web?`, "Đăng lại")) && lam(() => goi("article_set_pub", { ...id(a), p_to: "live" }), "Đã đăng lại."),
    luuTru: async (a) => (await xacNhan("Lưu trữ", `Cất ${ten(a)} vào kho lưu trữ?${a.tt === "published" ? " Bài sẽ bị gỡ khỏi web." : ""} Khôi phục được bất cứ lúc nào.`, "Lưu trữ")) && lam(() => goi("article_set_pub", { ...id(a), p_to: "archived" }), "Đã lưu trữ."),
    khoiPhuc: (a) => lam(() => goi("article_set_pub", { ...id(a), p_to: "unpublished" }), "Đã khôi phục, bài ở trạng thái “Đã gỡ”."),
    ghim: (a) => lam(() => goi("article_pin", { ...id(a), p_on: !a.ghim }), a.ghim ? "Đã bỏ ghim." : "Đã ghim lên đầu chuyên mục."),
  };
}

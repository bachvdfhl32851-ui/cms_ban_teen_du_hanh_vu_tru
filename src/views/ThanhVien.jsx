import { goi } from "../api.js";
import { KHOA, QUYEN, VAI } from "../hang.js";
import { useCms } from "../kho-du-lieu.jsx";
import { Bang, The } from "../ui.jsx";

export default function ThanhVien() {
  const { members, perms, bai, toi, lam, ban } = useCms();
  const co = (r, p) => perms.some((x) => x.role === r && x.perm === p);
  const luu = (m, x) => lam(() => goi("member_set", { p_user: m.user_id, p_role: x.role ?? m.role ?? "", p_name: x.name ?? m.name }), "Đã lưu.");
  return (
    <>
      <The ic="nguoi" ten="Thành viên">
        <Bang cot={["Tên hiển thị", "Email", "Vai trò", { so: "Bài được giao" }]}>{members.map((m) => (
          <tr key={m.user_id}>
            <td><input key={m.name} defaultValue={m.name} maxLength="80" placeholder="Chưa đặt tên" aria-label={`Tên của ${m.email}`} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} onBlur={(e) => { const name = e.target.value.trim(); if (name !== m.name) luu(m, { name }); }} /></td>
            <td>{m.email}{m.user_id === toi.user_id && <> <span className="nhan">Bạn</span></>}</td>
            <td><select value={m.role || ""} disabled={ban || m.user_id === toi.user_id} aria-label={`Vai trò của ${m.email}`} onChange={(e) => luu(m, { role: e.target.value })}><option value="">Chưa giao (không vào được)</option>{Object.entries(VAI).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
            <td className="so">{bai.filter((a) => a.assignee === m.user_id).length}</td>
          </tr>
        ))}</Bang>
        <p className="mo">Thêm người: vào Supabase, mục Authentication › Users › Invite user, nhập email của họ. Người được mời hiện ở đây, sau đó chọn vai trò cho họ.</p>
      </The>
      <The ic="khoa" ten="Quyền của từng vai trò">
        <Bang className="ma-tran" cot={["Quyền", ...Object.values(VAI)]}>{QUYEN.map(([p, ten]) => (
          <tr key={p}><td>{ten}<small><code>{p}</code></small></td>{Object.keys(VAI).map((r) => { const khoa = KHOA[r]?.includes(p); return <td key={r}><input type="checkbox" checked={co(r, p)} disabled={ban || khoa} title={khoa ? "Bị khóa để không tự khóa mình" : undefined} aria-label={`${VAI[r]}: ${ten}`} onChange={(e) => lam(() => goi("perm_set", { p_role: r, p_perm: p, p_on: e.target.checked }))} /></td>; })}</tr>
        ))}</Bang>
        <p className="mo">Thay đổi có hiệu lực ngay với mọi người trong vai trò đó.</p>
      </The>
    </>
  );
}

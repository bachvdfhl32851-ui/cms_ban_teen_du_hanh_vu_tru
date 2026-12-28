import { tenMuc } from "../hang.js";
import { useCms, useThaoTac } from "../kho-du-lieu.jsx";
import { ngayGio } from "../tien-ich.js";
import { Bang, Diem, Nut, The, Trong } from "../ui.jsx";

const Bai = ({ a }) => <td className="rong"><a href={"#/bai/" + a.id}><b>{a.f.title}</b></a><small>{tenMuc(a.f)}</small></td>;

export default function PheDuyet() {
  const { bai, can, nguoi, ban } = useCms(), tt = useThaoTac();
  const duyet = can("content:approve"), dang = can("content:publish");
  const cho = bai.filter((a) => a.stage === "approval").sort((a, b) => (a.sent_at || "").localeCompare(b.sent_at || ""));
  const hen = bai.filter((a) => a.tt === "scheduled").sort((a, b) => a.dangLuc.localeCompare(b.dangLuc));
  return (
    <>
      <The ic="dat" ten={`Chờ duyệt (${cho.length})`}>{cho.length ? (
        <Bang cot={["Bài", "Loại", "Người gửi", "Hoàn thiện", ""]}>{cho.map((a) => (
          <tr key={a.id}><Bai a={a} /><td>{a.live ? "Bản sửa" : "Bài mới"}</td><td>{nguoi(a.sent_by) || "—"}<small>{ngayGio(a.sent_at)}</small></td><td><Diem n={a.diem} /></td>
            <td className="nuts">{duyet && dang && <><Nut nho kieu="chinh" ic="gui" disabled={ban} onClick={() => tt.duyet(a)}>Duyệt & đăng</Nut>{a.tt !== "published" && <Nut nho ic="lich" disabled={ban} onClick={() => tt.hen(a)}>Hẹn giờ</Nut>}</>}
              {duyet && <><Nut nho ic="trai" disabled={ban} onClick={() => tt.traLai(a)}>Trả lại</Nut><Nut nho kieu="do" disabled={ban} onClick={() => tt.tuChoi(a)}>Từ chối</Nut></>}</td></tr>
        ))}</Bang>
      ) : <Trong><p>Không có bài chờ duyệt. Bài tới đây sau bước “Kiểm tra nguồn & SEO”.</p></Trong>}</The>
      <The ic="lich" ten={`Đã duyệt, chờ tới giờ (${hen.length})`}>{hen.length ? (
        <Bang cot={["Bài", "Giờ đăng", ""]}>{hen.map((a) => (
          <tr key={a.id}><Bai a={a} /><td>{ngayGio(a.dangLuc)}</td><td className="nuts">{dang && <><Nut nho kieu="chinh" ic="gui" disabled={ban} onClick={() => tt.dangNgay(a)}>Đăng ngay</Nut><Nut nho ic="lich" disabled={ban} onClick={() => tt.doiLich(a)}>Đổi giờ</Nut><Nut nho kieu="do" disabled={ban} onClick={() => tt.huyLich(a)}>Hủy lịch</Nut></>}</td></tr>
        ))}</Bang>
      ) : <Trong><p>Không có bài hẹn giờ. Tới giờ, bài tự hiện trên web.</p></Trong>}</The>
    </>
  );
}

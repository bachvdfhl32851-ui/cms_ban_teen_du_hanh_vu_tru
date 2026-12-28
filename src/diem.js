/* Điểm hoàn thiện và lỗi SEO, tính từ những gì đã điền, không ước lượng. */
import { SLUG, demTu } from "./tien-ich.js";

export function diem(f, slug) {
  const tu = demTu(f.body), lq = f.related.length, nguon = f.refs;
  const muc = [
    ["Tiêu đề không quá 90 ký tự", 10, f.title && f.title.length <= 90, `${f.title.length}/90`],
    ["Đường dẫn không dấu, nối gạch ngang", 5, SLUG.test(slug)],
    ["Tóm tắt không quá 300 ký tự", 10, f.sapo && f.sapo.length <= 300, `${f.sapo.length}/300`],
    ["Nội dung từ 300 chữ", 10, tu >= 300, `${tu} chữ`],
    ["Có chuyên mục và tiểu mục", 5, f.section && f.tag],
    ["Có tác giả", 5, f.author],
    ["Có người kiểm tra", 5, f.reviewer],
    ["Có ảnh bìa", 5, f.cover],
    ["Ảnh bìa có mô tả", 5, f.cover && f.cover_alt],
    ["Ít nhất 3 hashtag", 10, f.tags.length >= 3, `${f.tags.length}`],
    ["Mô tả SEO 50–160 ký tự", 10, f.meta.length >= 50 && f.meta.length <= 160, `${f.meta.length}`],
    ["Có nguồn tham khảo", 10, nguon.length > 0, `${nguon.length}`],
    ["Mọi nguồn có ngày kiểm tra", 5, nguon.length > 0 && nguon.every((x) => x.date)],
    ["Đủ 3 bài liên quan", 5, lq >= 3, `${lq}/3`],
  ].map(([ten, d, dat, ct]) => ({ ten, d, dat: !!dat, ct }));
  const tong = muc.reduce((s, m) => s + m.d, 0);
  return { diem: Math.round((muc.reduce((s, m) => s + (m.dat ? m.d : 0), 0) * 100) / tong), muc };
}

export const SEO_LOI = {
  title: "Tiêu đề quá 90 ký tự", seotitle: "Tiêu đề SEO quá 60 ký tự", "meta-trong": "Chưa có mô tả SEO", "meta-dai": "Mô tả SEO quá 160 ký tự",
  "meta-ngan": "Mô tả SEO dưới 50 ký tự", sapo: "Tóm tắt trống hoặc quá 300 ký tự", anh: "Thiếu ảnh bìa", alt: "Ảnh bìa chưa có mô tả",
};
export function loiSeo(f) {
  const m = f.meta.length;
  return [
    f.title.length > 90 && "title", f.seo_title.length > 60 && "seotitle",
    m === 0 ? "meta-trong" : m > 160 ? "meta-dai" : m < 50 && "meta-ngan",
    (!f.sapo || f.sapo.length > 300) && "sapo", !f.cover ? "anh" : !f.cover_alt && "alt",
  ].filter(Boolean);
}

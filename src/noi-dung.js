/* Đổi chữ người viết gõ thành các khối nội dung. File này chép y nguyên sang repo web (src/noi-dung.js),
   sửa một bên thì chép sang bên kia để xem trước trong CMS luôn giống trên web.
   Cách đoạn bằng một dòng trống:
     ## Tiêu đề        ### Tiêu đề nhỏ        - gạch đầu dòng
     > trích dẫn       > — người nói (dòng cuối, không bắt buộc)
     ![chú thích](ảnh)     @[chú thích](link YouTube) */
const YT = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/;
export const maYoutube = (url) => url.match(YT)?.[1] || "";

export const tachKhoi = (chu) => String(chu || "").replace(/\r/g, "").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
  const anh = s.match(/^!\[(.*)\]\((https?:\/\/\S+)\)$/);
  if (anh) return { t: "img", cap: anh[1], alt: anh[1], src: anh[2] };
  const video = s.match(/^@\[(.*)\]\((\S+)\)$/);
  if (video && maYoutube(video[2])) return { t: "embed", cap: video[1], src: `https://www.youtube-nocookie.com/embed/${maYoutube(video[2])}` };
  if (s.startsWith("### ")) return { t: "h3", x: s.slice(4) };
  if (s.startsWith("## ")) return { t: "h", x: s.slice(3) };
  if (s.startsWith("- ")) return { t: "ul", items: s.split("\n").map((l) => l.replace(/^- /, "")) };
  if (s.startsWith("> ")) {
    const dong = s.split("\n").map((l) => l.replace(/^> ?/, "").trim());
    const who = dong.length > 1 && /^[—–-] /.test(dong.at(-1)) ? dong.pop().replace(/^[—–-] /, "") : undefined;
    return { t: "quote", x: dong.join(" "), who };
  }
  return { t: "p", x: s };
});

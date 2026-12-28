-- NÂNG CẤP CƠ SỞ DỮ LIỆU CHO CMS MỚI CỦA BẢN TEEN
-- Dán toàn bộ file vào Supabase > SQL Editor rồi bấm Run. Chạy lại nhiều lần vẫn an toàn.
-- Không xóa bảng hay bài nào. Sau khi chạy, CMS cũ không lưu bài được nữa (cần đưa CMS mới lên ngay);
-- muốn quay về CMS cũ thì chạy quay-lai.sql.

begin;

-- ========== 1. BẢNG posts: bản công khai mà web đang đọc ==========
alter table public.posts
  add column if not exists publish_at timestamptz,
  add column if not exists updated_at timestamptz,
  add column if not exists cover_alt text not null default '',
  add column if not exists tags text[] not null default '{}',
  add column if not exists seo_title text not null default '',
  add column if not exists meta text not null default '',
  add column if not exists refs jsonb not null default '[]',
  add column if not exists related text[] not null default '{}',
  add column if not exists pinned boolean not null default false;
update public.posts set publish_at = created_at where publish_at is null;
alter table public.posts alter column publish_at set default now(), alter column publish_at set not null;
alter table public.posts drop constraint if exists posts_section_check;
alter table public.posts add constraint posts_section_check check (section in ('radar','kham-pha','la-ban','song'));

-- ========== 2. BẢNG MỚI ==========
create table if not exists public.members (
  user_id uuid primary key references auth.users on delete cascade,
  email text not null default '',
  name text not null default '',
  role text check (role in ('admin','btv','tt')),   -- null = chưa được giao vai trò, chưa vào được CMS
  created_at timestamptz not null default now()
);
create table if not exists public.role_perms (
  role text not null check (role in ('admin','btv','tt')),
  perm text not null check (perm in ('admin:access','draft:write','source:review','content:approve','content:publish',
    'content:edit_any','content:archive','categories:manage','taxonomy:manage','media:manage','analytics:view',
    'distribution:schedule','roles:manage')),
  primary key (role, perm)
);
create table if not exists public.articles (
  id bigint generated always as identity primary key,
  post_id bigint unique references public.posts on delete set null,
  slug text unique not null,
  pub text not null default 'never' check (pub in ('never','live','unpublished','archived')),
  live jsonb,                                       -- nội dung bản công khai gần nhất
  work jsonb,                                       -- nội dung bản đang xử lý, null khi không có
  stage text check (stage in ('draft','editing','review','approval')),
  assignee uuid references public.members on delete set null,
  rejected text not null default '',
  sent_by uuid references public.members on delete set null,
  sent_at timestamptz,
  archived_at timestamptz,
  was_public boolean not null default false,        -- độc giả đã từng thấy bài: khóa đường dẫn kể cả khi hủy lịch
  created_by uuid references public.members on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  rev int not null default 1,                       -- tăng mỗi lần đổi, để biết có người vừa sửa cùng bài
  check ((work is null) = (stage is null))
);
create table if not exists public.article_history (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.articles on delete cascade,
  at timestamptz not null default now(),
  who uuid references public.members on delete set null,
  what text not null,
  snap jsonb
);
create index if not exists article_history_article on public.article_history (article_id, id desc);
create table if not exists public.article_notes (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.articles on delete cascade,
  at timestamptz not null default now(),
  who uuid references public.members on delete set null,
  body text not null check (length(body) between 1 and 1000)
);
create index if not exists article_notes_article on public.article_notes (article_id, id desc);
create table if not exists public.hashtags (
  name text primary key check (length(name) between 1 and 40 and name = btrim(name))
);
create table if not exists public.channel_posts (
  article_id bigint not null references public.articles on delete cascade,
  channel text not null check (channel in ('fb','zalo','tiktok')),
  body text not null check (length(body) <= 5000),
  status text not null default 'draft' check (status in ('draft','pending','approved')),
  updated_by uuid default auth.uid() references public.members on delete set null,
  updated_at timestamptz not null default now(),
  primary key (article_id, channel)
);
create table if not exists public.channel_schedule (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.articles on delete cascade,
  channel text not null check (channel in ('fb','zalo','tiktok')),
  at timestamptz not null,
  status text not null default 'planned' check (status in ('planned','done','failed')),
  note text not null default '' check (length(note) <= 200),
  created_by uuid default auth.uid() references public.members on delete set null
);
create table if not exists public.settings (
  key text primary key check (key in ('stale_months')),
  value jsonb not null
);
-- Trang và bài cũ nằm trong mã nguồn web: dùng để đếm lượt xem và không cho bài mới trùng đường dẫn.
create table if not exists public.view_keys (key text primary key, title text not null);
-- Chỉ có tổng số lượt theo ngày, theo bài, theo nguồn. Không lưu IP hay thông tin nào của độc giả.
create table if not exists public.page_views (
  day date not null,
  key text not null,
  source text not null check (source in ('search','social','internal','direct','other')),
  n int not null default 0,
  primary key (day, key, source)
);

-- ========== 3. DỮ LIỆU BAN ĐẦU ==========
insert into public.members (user_id, email, role)
  select u.id, coalesce(u.email, ''), case when a.user_id is not null then 'admin' end
  from auth.users u left join public.admins a on a.user_id = u.id
  on conflict (user_id) do nothing;

do $$ begin
  if not exists (select 1 from public.role_perms) then
    insert into public.role_perms (role, perm)
      select 'admin', p from unnest(array['admin:access','draft:write','source:review','content:approve','content:publish',
        'content:edit_any','content:archive','categories:manage','taxonomy:manage','media:manage','analytics:view',
        'distribution:schedule','roles:manage']) p
      union all select 'btv', p from unnest(array['admin:access','draft:write','source:review','taxonomy:manage','media:manage','analytics:view']) p
      union all select 'tt', p from unnest(array['admin:access','analytics:view','distribution:schedule']) p;
  end if;
  if not exists (select 1 from public.hashtags) then
    insert into public.hashtags (name) select unnest(array['Học đường','Kỹ năng','Sức khỏe tinh thần','Mạng xã hội','An toàn mạng',
      'Hướng nghiệp','Gia đình','Tình bạn','Khoa học','Công nghệ','Môi trường','Lịch sử','Địa lý','Văn hóa','Dân tộc','Sách','Phim','Âm nhạc','Trò chơi','Mẹo vặt']);
  end if;
end $$;
insert into public.settings (key, value) values ('stale_months', '12') on conflict do nothing;

insert into public.view_keys (key, title) values
  ('trang:trang-chu', 'Trang chủ'),
  ('trang:radar', 'Radar 24/7'),
  ('trang:kham-pha', 'Trạm khám phá'),
  ('trang:la-ban', 'La bàn tuổi teen'),
  ('trang:song-giai-tri', 'Sóng giải trí'),
  ('trang:ong-ngam', 'Ống ngắm đa chiều'),
  ('trang:trai-nghiem', 'Tọa độ trải nghiệm'),
  ('trang:danh-sach', 'Danh sách Video / Photostory'),
  ('80-nam-vov-thanh-am-di-cung-nam-thang-tuoi-tho', '80 năm VOV: Thanh âm đi cùng năm tháng tuổi thơ'),
  ('nhan-dien-3-hinh-thuc-lua-dao-mang-hoc-sinh-hoc-online', 'Cách nhận diện 3 hình thức lừa đảo mạng nhắm vào học sinh học online'),
  ('hoc-sinh-va-quy-dinh-moi-ve-an-toan-giao-thong', 'Học sinh và quy định mới về an toàn giao thông đường bộ'),
  ('giai-dau-the-thao-hoc-duong-cuoi-nam-2026', 'Những giải đấu thể thao học đường đang diễn ra'),
  ('phat-dong-hai-san-choi-stem-ai-va-toan-hoc', 'Phát động hai sân chơi STEM, AI và Toán học cho học sinh phổ thông'),
  ('u-te-suoc-khe-chan-de-nhip-doi-tu-tren-mang', '“Ủ tê”, “suộc”, “khê”, “chan đê” và nhịp đổi từ liên tục trên mạng'),
  ('giao-luu-320-dai-bieu-quoc-hoi-tre-em-2026', 'Giao lưu, gặp mặt 320 đại biểu thiếu nhi tham dự Quốc hội trẻ em lần thứ III - năm 2026'),
  ('xet-danh-hieu-hoc-sinh-xuat-sac-hoc-sinh-gioi', 'Xét danh hiệu học sinh xuất sắc, học sinh giỏi hiện nay có khó không?'),
  ('ngay-van-hoa-viet-nam-suc-manh-trong-doi-song', 'Ngày Văn hóa Việt Nam: Để văn hóa không chỉ là ngày hội mà trở thành sức mạnh trong đời sống'),
  ('ton-vinh-15-guong-thanh-nien-song-dep-2026', 'Tôn vinh 15 gương Thanh niên sống đẹp năm 2026'),
  ('lich-kiem-tra-hoc-ky-i-theo-de-chung', 'Lịch kiểm tra học kỳ I theo đề chung của các tỉnh, thành phố'),
  ('canva-creative-challenge-vong-chung-ket-quoc-gia', 'Những tài năng sáng tạo miền Bắc và miền Trung tiến vào Chung kết Quốc gia Canva Creative Challenge 2026–2027'),
  ('hoc-sinh-ha-noi-gianh-6-huy-chuong-ijso-2026', 'Học sinh Hà Nội giành 6 huy chương tại Olympic Khoa học trẻ quốc tế 2026'),
  ('dau-an-15-nam-giai-thuong-vu-a-dinh', 'Dấu ấn 15 năm Giải thưởng Vừ A Dính, tôn vinh những tấm gương đẹp của bản làng'),
  ('vinh-danh-133-hoc-sinh-sinh-vien-thanh-nien-dan-toc-thieu-so', 'Vinh danh 133 học sinh, sinh viên, thanh niên dân tộc thiểu số xuất sắc, tiêu biểu'),
  ('nhung-hinh-anh-dau-tien-ve-vu-tru-vo-hinh-tu-kinh-vien-vong-roman', 'Những hình ảnh đầu tiên về “vũ trụ vô hình” từ kính viễn vọng Roman'),
  ('mua-sao-bang-geminids-co-gi-dac-biet-vi-sao-nam-nay-de-dang-quan-sat', 'Mưa sao băng Geminids có gì đặc biệt, vì sao năm nay dễ dàng quan sát?'),
  ('tham-vong-phat-hien-trai-dat-2-0-bang-kinh-thien-van-kieu-moi', 'Tham vọng phát hiện “Trái Đất 2.0” bằng kính thiên văn kiểu mới'),
  ('nasa-va-spacex-phong-thanh-cong-ve-tinh-khi-hau', 'NASA và SpaceX phóng thành công vệ tinh khí hậu'),
  ('vi-sao-con-nguoi-khong-co-duoi-nhu-cac-loai-dong-vat-khac', 'Vì sao con người không có đuôi như các loài động vật khác?'),
  ('hoc-sinh-tieu-hoc-trai-nghiem-lop-hoc-trong-rung-tap-thoi-quen-tiet-kiem-nuoc', 'Học sinh tiểu học trải nghiệm "lớp học trong rừng", tập thói quen tiết kiệm nước'),
  ('hoc-sinh-ho-bien-vo-chuoi-ba-mia-thanh-vat-lieu-xanh-phu-kien-thoi-trang', 'Học sinh ''hô biến'' vỏ chuối, bã mía... thành vật liệu xanh, phụ kiện thời trang'),
  ('ly-nhua-mat-bao-lau-de-phan-huy', 'Ly nhựa mất bao lâu để phân hủy? Hành trình sau 15 phút sử dụng'),
  ('vi-sao-ai-bia-ra-su-kien-nghe-rat-muot', 'Vì sao AI “bịa” ra sự kiện nghe rất mượt?'),
  ('stem-thi-nghiem-chiec-thia-nhua-ma-thuat', 'STEM: Cùng khám phá thí nghiệm với chiếc thìa nhựa ma thuật!'),
  ('tu-song-phat-thanh-1945-den-sieu-tram-da-phuong-tien-80-nam-luu-tru-cua-vov', 'Từ sóng phát thanh 1945 đến siêu trạm đa phương tiện: 80 năm lưu trữ của VOV'),
  ('dau-an-mua-dong-lich-su-1946', 'Dấu ấn mùa đông lịch sử năm 1946 qua những “địa chỉ đỏ” giữa lòng Thủ đô'),
  ('dia-tang-duoi-nen-dien-kinh-thien', 'Phát hiện địa tầng 1.300 năm dưới nền chính điện Kính Thiên'),
  ('ky-vat-ke-chuyen-long-dan', 'Kỷ vật kể chuyện lòng dân'),
  ('phat-hien-moi-ve-thanh-co-chau-sa-cua-nguoi-cham-co-con-kha-nguyen-ven', 'Phát hiện mới về Thành cổ Châu Sa của người Chăm cổ còn khá nguyên vẹn'),
  ('bach-ma-khu-rung-ky-la-noi-he-sinh-thai-mien-bac-va-mien-nam-gap-go', 'Bạch Mã – khu rừng kỳ lạ nơi hệ sinh thái miền Bắc và miền Nam gặp gỡ'),
  ('nhung-vien-ngoc-biet-bay-am-tham-gieo-mam-song-cho-cac-canh-rung-viet-nam', 'Những “viên ngọc biết bay” âm thầm gieo mầm sống cho các cánh rừng Việt Nam'),
  ('suoi-nguon-tay-nguyen-dong-nuoc-nuoi-duong-su-song-va-van-hoa-dai-ngan', 'Suối nguồn Tây Nguyên: Dòng nước nuôi dưỡng sự sống và văn hóa đại ngàn'),
  ('he-sinh-thai-ben-trong-hang-son-doong', 'Hệ sinh thái bên trong Hang Sơn Đoòng'),
  ('cho-phien-vung-cao-food-tour', 'Chợ phiên vùng cao: Food tour độc đáo giữa đại ngàn'),
  ('tro-choi-dan-gian-roi-man-hinh-nhap-cuoc', 'Rời màn hình, nhập cuộc: Bạn chinh phục được bao nhiêu trò chơi dân gian?'),
  ('giai-ma-mat-ma-hoa-tiet-tho-cam', 'Giải mã “mật mã” họa tiết trên một số trang phục thổ cẩm'),
  ('tuc-nhuom-rang-den-cua-nguoi-viet', 'Tục nhuộm răng đen của người Việt có từ bao giờ, ý nghĩa là gì?'),
  ('kien-truc-nha-san', 'Kiến trúc nhà sàn: Nét đẹp văn hóa của các dân tộc Việt Nam'),
  ('chu-nom-trong-hanh-trinh-di-san-van-hoa-dan-toc', 'Chữ Nôm trong hành trình di sản văn hóa dân tộc'),
  ('non-la-viet-nam', 'Nón lá Việt Nam: Biểu tượng văn hóa và hành trình giữ nghề truyền thống'),
  ('nhac-cu-truyen-thong-cac-dan-toc-viet-nam', 'Đa dạng, độc đáo nhạc cụ truyền thống các dân tộc Việt Nam'),
  ('phong-tuc-cuoi-hoi-dau-nam-cua-cac-dan-toc', 'Đặc sắc phong tục cưới hỏi đầu năm của các dân tộc'),
  ('mua-roi-nuoc-doi-song-tinh-than-huyen-ao-tren-mat-nuoc', 'Múa rối nước: Một đời sống tinh thần huyền ảo trên mặt nước'),
  ('dieu-gi-dang-trong-tam-tri-ban', 'Điều gì đang ở trong tâm trí bạn?'),
  ('nhap-mon-xe-buyt', '“Nhập môn” xe buýt: 5 điều teen nhất định phải biết'),
  ('thoat-bay-overthinking', 'Thoát bẫy overthinking: Khi não bộ tự vẽ ra “1001” kịch bản lo âu'),
  ('huong-noi-huong-ngoai-hay-huong-lung-tung', 'Hướng nội, hướng ngoại hay “hướng lung tung”?'),
  ('vuot-qua-su-tri-hoan', 'Bí quyết giúp học sinh vượt qua sự trì hoãn'),
  ('quan-ly-tien-tieu-vat', 'Tiền tiêu vặt: bài học nhỏ để tiêu dùng thông minh'),
  ('ngoi-hoc-dung-tu-the', 'Ngồi học sai tư thế: lưng và mắt cùng “kêu cứu”'),
  ('cham-soc-da-tuoi-day-thi', 'Chăm sóc da tuổi dậy thì đúng cách'),
  ('tuoi-day-thi-nen-va-khong-nen', 'Tuổi dậy thì nên và không nên làm gì để phát triển lành mạnh?'),
  ('la-chan-cho-hoc-sinh-ky-nguyen-so', 'Trao “lá chắn” cho học sinh trong kỷ nguyên số'),
  ('don-dep-goc-hoc-tap', 'Teen nên dọn dẹp và tân trang góc học tập sao cho khoa học?'),
  ('du-lieu-may-moc-khong-chi-danh-cho-dan-gioi-toan', 'Làm việc với dữ liệu, con số và máy móc: Không chỉ dành cho dân "siêu giỏi toán"!'),
  ('giao-thong-hoc-duong', 'Trang bị kỹ năng tham gia giao thông an toàn cho học sinh từ những tình huống thực tế'),
  ('huong-nghiep-thoi-so', 'Đồng hành cùng trò tìm hiểu nghề nghiệp trong thời đại công nghệ số'),
  ('visa-tuoi-15', 'Giải pháp số hỗ trợ định hướng nghề nghiệp sớm cho học sinh THCS'),
  ('bo-loc-so', 'Kỳ 4: Cẩm nang “bộ lọc số”: “Kháng độc” trên không gian mạng'),
  ('ngung-so-sanh', 'Làm sao ngừng so sánh bản thân trên mạng xã hội? 7 cách hiệu quả'),
  ('nghe-tu-so-thich', 'Định hướng nghề nghiệp từ sở thích'),
  ('5-cong-nghe', '5 công nghệ sẽ thay đổi tương lai loài người'),
  ('bi-kip-khong-xit-keo', 'Bí kíp để không bị "xịt keo" lúc chuyển từ khung chat ra ngoài sân trường'),
  ('chia-viec-nha-ca-nha-cung-mat-long', 'Nhà sạch thì mát, chia việc nhà sao cho cả gia đình cùng "mát lòng"?'),
  ('ket-ban-o-truong-moi', 'Chuyển trường, làm sao để có bạn mới?'),
  ('noi-chuyen-voi-bo-me-khi-khac-goc-nhin', 'Nói chuyện với bố mẹ để không biến thành “cuộc tranh luận”: Bí kíp mở lời khi khác góc nhìn'),
  ('khoa-tu-mua-he-va-du-lich-ky-nang', 'Bên trong khóa tu mùa hè và các chuyến du lịch kỹ năng có gì lôi cuốn?'),
  ('bot-run-khi-thuyet-trinh', '8 bí quyết cải thiện kỹ năng thuyết trình trước đám đông'),
  ('tu-choi-kheo-leo', 'Những cách nói lời từ chối khéo léo, giúp bạn bớt áy náy lại không làm sứt mẻ mối quan hệ'),
  ('lam-viec-nhom-khong-ai-ganh-mot-minh', 'Khóc cười với teamwork phiên bản chỉ mình một teen "work"'),
  ('gemini-study-notebooks', 'Google ra mắt tính năng Study notebooks trên Gemini'),
  ('phuong-phap-pomodoro', 'Học ít nhưng hiệu quả: Thử ngay phương pháp Pomodoro!'),
  ('ngu-ngon-song-khoe', 'Ngủ ngon, sống khỏe'),
  ('tai-che-do-noi-that-cu', 'Biến đồ cũ thành mới: 12 ý tưởng tái chế nội thất'),
  ('6-meo-quan-ly-thoi-gian', '6 mẹo quản lý thời gian đơn giản nhưng hiệu quả')
  on conflict (key) do update set title = excluded.title;

-- Bài đã viết bằng CMS cũ (nếu có) được đưa sang quy trình mới, giữ nguyên trạng thái.
insert into public.articles (post_id, slug, pub, live, work, stage, created_at, updated_at)
  select p.id, p.slug, case when p.published then 'live' else 'never' end,
    case when p.published then c.d end, case when not p.published then c.d end, case when not p.published then 'draft' end,
    p.created_at, p.created_at
  from public.posts p
  cross join lateral (select jsonb_build_object('title', p.title, 'sapo', p.sapo, 'body', p.body, 'section', p.section, 'tag', p.tag,
    'cover', p.cover, 'cover_alt', p.cover_alt, 'author', coalesce(p.author, ''), 'reviewer', '', 'tags', to_jsonb(p.tags),
    'related', to_jsonb(p.related), 'seo_title', p.seo_title, 'meta', p.meta, 'refs', p.refs, 'note', '') as d) c
  where not exists (select 1 from public.articles a where a.post_id = p.id);
insert into public.article_history (article_id, at, what, snap)
  select a.id, a.created_at, 'Chuyển từ CMS cũ', coalesce(a.live, a.work) from public.articles a
  where not exists (select 1 from public.article_history h where h.article_id = a.id);

-- ========== 4. HÀM KIỂM TRA QUYỀN ==========
create or replace function public.can(p text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from members m join role_perms r on r.role = m.role where m.user_id = auth.uid() and r.perm = p)
$$;

create or replace function public.need(variadic ps text[]) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare p text;
begin
  foreach p in array ps loop
    if not can(p) then raise exception 'Vai trò của bạn không có quyền làm việc này.' using errcode = '42501'; end if;
  end loop;
end $$;

create or replace function public.can_edit(a public.articles) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select can('draft:write') and (a.assignee is null or a.assignee = auth.uid() or can('content:edit_any'))
$$;

create or replace function public.grab(p_id bigint) returns public.articles
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles;
begin
  perform need('admin:access');
  select * into a from articles where id = p_id for update;
  if not found then raise exception 'Không tìm thấy bài này, có thể bài vừa bị xóa.'; end if;
  return a;
end $$;

create or replace function public.log_it(p_id bigint, p_what text, p_snap jsonb default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into article_history (article_id, who, what, snap) values (p_id, auth.uid(), p_what, p_snap);
  update articles set updated_at = now(), rev = rev + 1 where id = p_id;
end $$;

-- Chỉ giữ các trường đã biết, đúng kiểu, đúng độ dài.
create or replace function public.clean_content(d jsonb) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'title', left(btrim(coalesce(d->>'title', '')), 200),
    'sapo', left(btrim(coalesce(d->>'sapo', '')), 600),
    'body', left(coalesce(d->>'body', ''), 200000),
    'section', case when d->>'section' in ('radar','kham-pha','la-ban','song') then d->>'section' else '' end,
    'tag', left(coalesce(d->>'tag', ''), 60),
    'cover', case when d->>'cover' ~ '^https?://\S+$' then left(d->>'cover', 500) else '' end,
    'cover_alt', left(btrim(coalesce(d->>'cover_alt', '')), 200),
    'author', left(btrim(coalesce(d->>'author', '')), 120),
    'reviewer', left(coalesce(d->>'reviewer', ''), 36),
    'tags', coalesce((select jsonb_agg(left(x, 40) order by o) from jsonb_array_elements_text(
      case when jsonb_typeof(d->'tags') = 'array' then d->'tags' else '[]' end) with ordinality e(x, o) where o <= 12), '[]'),
    'related', coalesce((select jsonb_agg(left(x, 120) order by o) from jsonb_array_elements_text(
      case when jsonb_typeof(d->'related') = 'array' then d->'related' else '[]' end) with ordinality e(x, o) where o <= 3 and x <> ''), '[]'),
    'seo_title', left(btrim(coalesce(d->>'seo_title', '')), 120),
    'meta', left(btrim(coalesce(d->>'meta', '')), 400),
    'refs', coalesce((select jsonb_agg(jsonb_build_object('name', left(coalesce(x->>'name', ''), 200),
      'url', case when x->>'url' ~ '^https?://\S+$' then left(x->>'url', 500) else '' end,
      'date', case when x->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then x->>'date' else '' end,
      'status', case when x->>'status' in ('new','ok','recheck','broken') then x->>'status' else 'new' end) order by o)
      from jsonb_array_elements(case when jsonb_typeof(d->'refs') = 'array' then d->'refs' else '[]' end) with ordinality e(x, o) where o <= 30), '[]'),
    'note', left(btrim(coalesce(d->>'note', '')), 600))
$$;

create or replace function public.check_ready(d jsonb) returns void
language plpgsql immutable set search_path = public, pg_temp as $$
declare thieu text;
begin
  select string_agg(v, ', ' order by o) into thieu from (values
    (1,'title','tiêu đề'), (2,'section','chuyên mục'), (3,'tag','tiểu mục'), (4,'cover','ảnh bìa'), (5,'sapo','tóm tắt'), (6,'body','nội dung')
  ) t(o, k, v) where btrim(coalesce(d->>k, '')) = '';
  if thieu is not null then raise exception 'Còn thiếu: %.', thieu; end if;
end $$;

create or replace function public.check_slug(p_slug text, p_self bigint) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 90 then
    raise exception 'Đường dẫn chỉ gồm chữ thường không dấu, số và gạch ngang, tối đa 90 ký tự.'; end if;
  if exists (select 1 from articles where slug = p_slug and id is distinct from p_self)
    or exists (select 1 from view_keys where key = p_slug) then
    raise exception 'Đường dẫn này đã có bài khác dùng.'; end if;
end $$;

-- Chép bản đang xử lý sang bảng posts (bản web đọc). Ghi chú nội bộ, người kiểm tra không được chép.
create or replace function public.push_live(p_id bigint, p_at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles; d jsonb; pid bigint; lan_dau boolean;
begin
  select * into a from articles where id = p_id;
  d := a.work;
  lan_dau := a.live is null;
  pid := a.post_id;
  if pid is null then
    insert into posts (slug, section, tag, title, sapo, cover, body) values
      (a.slug, d->>'section', d->>'tag', d->>'title', d->>'sapo', d->>'cover', d->>'body') returning id into pid;
  end if;
  update posts set slug = a.slug, section = d->>'section', tag = d->>'tag', title = d->>'title', sapo = d->>'sapo',
    author = d->>'author', cover = d->>'cover', cover_alt = d->>'cover_alt', body = d->>'body',
    tags = array(select jsonb_array_elements_text(d->'tags')), related = array(select jsonb_array_elements_text(d->'related')),
    seo_title = d->>'seo_title', meta = d->>'meta',
    refs = coalesce((select jsonb_agg(jsonb_build_object('name', x->>'name', 'url', x->>'url')) from jsonb_array_elements(d->'refs') x), '[]'),
    published = true,
    publish_at = coalesce(p_at, publish_at), created_at = coalesce(p_at, created_at),
    updated_at = case when lan_dau then null else now() end
    where id = pid;
  update articles set post_id = pid, live = work, work = null, stage = null, pub = 'live', rejected = '', archived_at = null where id = p_id;
end $$;

-- ========== 5. THAO TÁC TRÊN BÀI ==========
create or replace function public.article_create(p_title text, p_slug text, p_section text) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id bigint; s text; goc text; k int := 2; d jsonb;
begin
  perform need('admin:access', 'draft:write');
  if btrim(coalesce(p_title, '')) = '' then raise exception 'Cần nhập tiêu đề.'; end if;
  goc := btrim(left(p_slug, 80), '-'); s := goc;
  while exists (select 1 from articles where slug = s) or exists (select 1 from view_keys where key = s) loop s := goc || '-' || k; k := k + 1; end loop;
  perform check_slug(s, null);
  d := clean_content(jsonb_build_object('title', p_title, 'section', p_section));
  insert into articles (slug, work, stage, assignee, created_by) values (s, d, 'draft', auth.uid(), auth.uid()) returning id into v_id;
  perform log_it(v_id, 'Tạo bản nháp', d);
  return v_id;
end $$;

create or replace function public.article_save(p_id bigint, p_rev int, p_slug text, p_data jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); d jsonb := clean_content(p_data); s text; doi text;
begin
  if not can_edit(a) then raise exception 'Bài đang giao cho người khác hoặc vai trò của bạn không được sửa.' using errcode = '42501'; end if;
  if a.work is null then raise exception 'Bài không có bản nháp đang xử lý.'; end if;
  if a.stage = 'approval' then raise exception 'Bài đang chờ duyệt nên nội dung bị khóa.'; end if;
  if a.rev <> p_rev then raise exception 'Có người vừa thay đổi bài này. Hãy tải lại bài rồi sửa tiếp.' using errcode = 'PT409'; end if;
  if d->>'title' = '' then raise exception 'Tiêu đề không được để trống.'; end if;
  s := case when a.live is null then p_slug else a.slug end;   -- bài đã lên web thì giữ nguyên đường dẫn
  if s <> a.slug then perform check_slug(s, a.id); end if;
  select string_agg(v, ', ' order by o) into doi from (values (1,'title','tiêu đề'), (2,'sapo','tóm tắt'), (3,'body','nội dung'),
    (4,'section','chuyên mục'), (5,'tag','tiểu mục'), (6,'cover','ảnh bìa'), (7,'cover_alt','mô tả ảnh'), (8,'author','tác giả'),
    (9,'reviewer','người kiểm tra'), (10,'tags','hashtag'), (11,'related','bài liên quan'), (12,'seo_title','tiêu đề SEO'),
    (13,'meta','mô tả SEO'), (14,'refs','nguồn tham khảo'), (15,'note','ghi chú')) t(o, k, v) where d->k is distinct from a.work->k;
  if s <> a.slug then doi := concat_ws(', ', doi, 'đường dẫn'); end if;
  if doi is null then return a.rev; end if;
  update articles set work = d, slug = s where id = p_id;
  perform log_it(p_id, 'Lưu: sửa ' || doi, d);
  return a.rev + 1;
end $$;

create or replace function public.article_move(p_id bigint, p_to text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); ok boolean;
  ten constant jsonb := '{"draft":"Bản nháp","editing":"Đang biên tập","review":"Kiểm tra nguồn & SEO","approval":"Chờ duyệt"}';
begin
  if a.stage is null or not ten ? p_to or a.stage = p_to then raise exception 'Không chuyển được sang bước này.'; end if;
  ok := case when p_to = 'approval' then a.stage = 'review' and can('source:review')
             when a.stage = 'approval' then can('content:approve')
             when a.stage = 'review' then can('source:review') or can_edit(a)
             else can_edit(a) end;
  if not ok then raise exception 'Vai trò của bạn không được chuyển bài sang “%”.', ten->>p_to using errcode = '42501'; end if;
  if p_to = 'approval' then
    perform check_ready(a.work);
    update articles set stage = p_to, sent_by = auth.uid(), sent_at = now(), rejected = '' where id = p_id;
  else update articles set stage = p_to where id = p_id; end if;
  perform log_it(p_id, format('Chuyển bước: %s → %s', ten->>a.stage, ten->>p_to));
end $$;

create or replace function public.article_approve(p_id bigint, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); hien boolean;
begin
  perform need('content:approve', 'content:publish');
  if a.stage is distinct from 'approval' then raise exception 'Bài không ở bước Chờ duyệt.'; end if;
  perform check_ready(a.work);
  hien := a.pub = 'live' and exists (select 1 from posts where id = a.post_id and publish_at <= now());
  if p_at is not null and p_at <= now() then raise exception 'Thời điểm hẹn phải ở tương lai.'; end if;
  if p_at is not null and hien then raise exception 'Bài đang có trên web nên bản sửa được đăng ngay, không hẹn giờ.'; end if;
  -- bài đã từng lên web giữ nguyên ngày đăng gốc, trừ khi được hẹn giờ mới
  if hien then update articles set was_public = true where id = p_id; end if;
  perform push_live(p_id, case when p_at is not null then p_at when hien or a.pub in ('unpublished','archived') then null else now() end);
  perform log_it(p_id, case when p_at is not null then 'Duyệt và hẹn giờ đăng ' || to_char(p_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY')
    when a.live is null then 'Duyệt và đăng lên web' else 'Duyệt và đăng bản sửa, giữ nguyên đường dẫn' end, a.work);
end $$;

create or replace function public.article_send_back(p_id bigint, p_msg text, p_reject boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); m text := left(btrim(coalesce(p_msg, '')), 900);
begin
  perform need('content:approve');
  if a.stage is distinct from 'approval' then raise exception 'Bài không ở bước Chờ duyệt.'; end if;
  if m = '' then raise exception 'Cần ghi lý do cho người viết.'; end if;
  update articles set stage = case when p_reject then 'draft' else 'editing' end, rejected = case when p_reject then m else '' end where id = p_id;
  insert into article_notes (article_id, who, body) values (p_id, auth.uid(), case when p_reject then 'Từ chối: ' else 'Trả lại: ' end || m);
  perform log_it(p_id, case when p_reject then 'Từ chối, đưa về Bản nháp' else 'Trả lại kèm nhận xét' end);
end $$;

-- p_at null = đăng ngay; chỉ dùng cho bài đang hẹn giờ
create or replace function public.article_schedule(p_id bigint, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  perform need('content:publish');
  if a.pub <> 'live' or not exists (select 1 from posts where id = a.post_id and publish_at > now()) then raise exception 'Bài không có lịch hẹn giờ.'; end if;
  if p_at is not null and p_at <= now() then raise exception 'Thời điểm hẹn phải ở tương lai.'; end if;
  update posts set publish_at = coalesce(p_at, now()), created_at = coalesce(p_at, now()) where id = a.post_id;
  perform log_it(p_id, coalesce('Đổi giờ đăng sang ' || to_char(p_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY'), 'Đăng ngay, bỏ lịch hẹn'));
end $$;

create or replace function public.article_unschedule(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  perform need('content:publish');
  if a.pub <> 'live' or not exists (select 1 from posts where id = a.post_id and publish_at > now()) then raise exception 'Bài không có lịch hẹn giờ.'; end if;
  update posts set published = false, publish_at = now() where id = a.post_id;
  if a.was_public then
    update articles set pub = 'unpublished' where id = p_id;
  else
    update articles set pub = 'never', work = coalesce(work, live), stage = coalesce(stage, 'approval'), live = null where id = p_id;
  end if;
  perform log_it(p_id, 'Hủy lịch hẹn giờ');
end $$;

create or replace function public.article_set_pub(p_id bigint, p_to text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  if a.pub = 'live' and exists (select 1 from posts where id = a.post_id and publish_at > now()) then
    raise exception 'Bài đang hẹn giờ, hãy hủy lịch trước.'; end if;
  if p_to = 'unpublished' and a.pub = 'live' then perform need('content:publish');
  elsif p_to = 'live' and a.pub = 'unpublished' then perform need('content:publish');
  elsif p_to = 'archived' and a.pub in ('live','unpublished') then perform need('content:archive');
  elsif p_to = 'unpublished' and a.pub = 'archived' then perform need('content:archive');
  else raise exception 'Không đổi được trạng thái này.'; end if;
  update posts set published = (p_to = 'live'), updated_at = case when p_to = 'live' then now() else updated_at end where id = a.post_id;
  update articles set pub = p_to, was_public = true, archived_at = case when p_to = 'archived' then now() end where id = p_id;
  perform log_it(p_id, case when p_to = 'live' then 'Đăng lại' when p_to = 'archived' then 'Lưu trữ' when a.pub = 'archived' then 'Khôi phục từ lưu trữ' else 'Gỡ khỏi web' end);
end $$;

create or replace function public.article_start_update(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  if not can_edit(a) then raise exception 'Bài đang giao cho người khác hoặc vai trò của bạn không được sửa.' using errcode = '42501'; end if;
  if a.work is not null or a.live is null or a.pub = 'archived' then raise exception 'Không tạo được bản sửa cho bài này.'; end if;
  update articles set work = live || '{"note":""}', stage = 'draft', assignee = coalesce(assignee, auth.uid()) where id = p_id;
  perform log_it(p_id, 'Tạo bản sửa, bản trên web giữ nguyên');
end $$;

create or replace function public.article_discard(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  if not can_edit(a) then raise exception 'Bài đang giao cho người khác hoặc vai trò của bạn không được sửa.' using errcode = '42501'; end if;
  if a.live is null or a.work is null or a.stage = 'approval' then raise exception 'Không hủy được bản sửa này.'; end if;
  perform log_it(p_id, 'Hủy bản sửa, giữ bản trên web', a.work);
  update articles set work = null, stage = null, rejected = '' where id = p_id;
end $$;

create or replace function public.article_delete(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  if not can_edit(a) then raise exception 'Bài đang giao cho người khác hoặc vai trò của bạn không được sửa.' using errcode = '42501'; end if;
  if a.pub <> 'never' or a.stage = 'approval' then raise exception 'Chỉ xóa được bản nháp chưa từng đăng. Bài đã đăng thì dùng Lưu trữ.'; end if;
  delete from articles where id = p_id;
  delete from posts where id = a.post_id and not published;
end $$;

create or replace function public.article_restore(p_id bigint, p_history bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); h article_history;
begin
  if not can_edit(a) then raise exception 'Bài đang giao cho người khác hoặc vai trò của bạn không được sửa.' using errcode = '42501'; end if;
  if a.stage = 'approval' or a.pub = 'archived' then raise exception 'Bài đang chờ duyệt hoặc đã lưu trữ nên chưa khôi phục được.'; end if;
  select * into h from article_history where id = p_history and article_id = p_id and snap is not null;
  if not found then raise exception 'Phiên bản này không có nội dung để khôi phục.'; end if;
  update articles set work = clean_content(h.snap), stage = coalesce(stage, 'draft'), assignee = coalesce(assignee, auth.uid()) where id = p_id;
  perform log_it(p_id, 'Khôi phục nội dung lúc ' || to_char(h.at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') || ' vào bản nháp', clean_content(h.snap));
end $$;

create or replace function public.article_assign(p_id bigint, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id); ten text;
begin
  if not can_edit(a) then raise exception 'Vai trò của bạn không được giao bài này.' using errcode = '42501'; end if;
  if p_user is not null then
    select coalesce(nullif(name, ''), email) into ten from members where user_id = p_user and role is not null;
    if not found then raise exception 'Người này chưa có vai trò trong CMS.'; end if;
  end if;
  update articles set assignee = p_user where id = p_id;
  perform log_it(p_id, coalesce('Giao bài cho ' || ten, 'Bỏ giao bài'));
end $$;

create or replace function public.article_note(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform grab(p_id);
  if not (can('draft:write') or can('source:review') or can('content:approve')) then perform need('draft:write'); end if;
  if btrim(coalesce(p_body, '')) = '' then raise exception 'Nhận xét đang trống.'; end if;
  insert into article_notes (article_id, who, body) values (p_id, auth.uid(), left(btrim(p_body), 1000));
end $$;

create or replace function public.article_pin(p_id bigint, p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a articles := grab(p_id);
begin
  perform need('content:publish');
  if a.pub <> 'live' then raise exception 'Chỉ ghim được bài đang có trên web.'; end if;
  update posts set pinned = p_on where id = a.post_id;
  perform log_it(p_id, case when p_on then 'Ghim lên đầu chuyên mục' else 'Bỏ ghim' end);
end $$;

-- ========== 6. THÀNH VIÊN, QUYỀN, LƯỢT XEM ==========
create or replace function public.member_set(p_user uuid, p_role text, p_name text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform need('roles:manage');
  if p_user = auth.uid() and p_role is distinct from (select role from members where user_id = p_user) then
    raise exception 'Không tự đổi vai trò của mình, hãy nhờ quản trị viên khác.'; end if;
  update members set role = nullif(p_role, ''), name = left(btrim(coalesce(p_name, '')), 80) where user_id = p_user;
  if not found then raise exception 'Không tìm thấy thành viên này.'; end if;
end $$;

create or replace function public.perm_set(p_role text, p_perm text, p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform need('roles:manage');
  if p_role = 'admin' and p_perm in ('admin:access','roles:manage') then raise exception 'Quyền này của Quản trị viên bị khóa để không tự khóa mình.'; end if;
  if p_on then insert into role_perms values (p_role, p_perm) on conflict do nothing;
  else delete from role_perms where role = p_role and perm = p_perm; end if;
end $$;

-- Tài khoản mới được mời tự có mặt trong danh sách thành viên, chưa có vai trò.
create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into members (user_id, email) values (new.id, coalesce(new.email, '')) on conflict do nothing;
  return new;
end $$;
drop trigger if exists cms_new_user on auth.users;
create trigger cms_new_user after insert on auth.users for each row execute function public.on_new_user();

-- Web gọi hàm này mỗi lần mở trang. Khóa lạ bị bỏ qua để không ai nhồi được dữ liệu rác.
create or replace function public.count_view(p_key text, p_source text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_source not in ('search','social','internal','direct','other') then return; end if;
  if not exists (select 1 from view_keys where key = p_key)
    and not exists (select 1 from posts where slug = p_key and published and publish_at <= now()) then return; end if;
  insert into page_views as v (day, key, source, n) values ((now() at time zone 'Asia/Ho_Chi_Minh')::date, p_key, p_source, 1)
    on conflict (day, key, source) do update set n = v.n + 1;
end $$;

create or replace function public.view_stats(p_days int) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare tu date := (now() at time zone 'Asia/Ho_Chi_Minh')::date - (least(greatest(p_days, 1), 366) - 1); kq jsonb;
begin
  perform need('analytics:view');
  with v as (select * from page_views where day >= tu),
    d as (select day, sum(n) n from v group by day order by day),
    s as (select source, sum(n) n from v group by source order by 2 desc),
    k as (select v.key, coalesce(max(p.title), max(w.title), v.key) title, sum(v.n) n from v
      left join posts p on p.slug = v.key left join view_keys w on w.key = v.key group by v.key order by 3 desc limit 50)
  select jsonb_build_object('from', tu, 'total', coalesce((select sum(n) from v), 0),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'n', n) order by day) from d), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', source, 'n', n) order by n desc) from s), '[]'),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'title', title, 'n', n) order by n desc) from k), '[]')) into kq;
  return kq;
end $$;

-- ========== 7. PHÂN QUYỀN TRUY CẬP ==========
do $$ declare t text; f record; begin
  foreach t in array array['members','role_perms','articles','article_history','article_notes','hashtags','channel_posts','channel_schedule','settings','view_keys','page_views'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists "thanh vien xem" on public.%I', t);
    execute format('create policy "thanh vien xem" on public.%I for select to authenticated using (public.can(%L))', t,
      case when t = 'page_views' then 'analytics:view' else 'admin:access' end);
  end loop;
  -- hàm: khách chỉ gọi được count_view, thành viên gọi được các thao tác, hàm nội bộ không ai gọi trực tiếp
  for f in select p.oid::regprocedure as ten, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any(array[
    'can','need','can_edit','grab','log_it','clean_content','check_ready','check_slug','push_live','on_new_user','count_view','view_stats','member_set','perm_set',
    'article_create','article_save','article_move','article_approve','article_send_back','article_schedule','article_unschedule','article_set_pub',
    'article_start_update','article_discard','article_delete','article_restore','article_assign','article_note','article_pin']) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.ten);
    if f.proname = 'count_view' then execute format('grant execute on function %s to anon, authenticated', f.ten);
    elsif f.proname not in ('need','can_edit','grab','log_it','clean_content','check_ready','check_slug','push_live','on_new_user') then
      execute format('grant execute on function %s to authenticated', f.ten);
    end if;
  end loop;
end $$;

-- Thành viên xem được dòng của chính mình kể cả khi chưa có vai trò, để CMS báo đúng tình trạng.
drop policy if exists "xem chinh minh" on public.members;
create policy "xem chinh minh" on public.members for select to authenticated using (user_id = auth.uid());

-- Bảng ghi thẳng được (không thuộc quy trình duyệt)
grant insert, delete on public.hashtags to authenticated;
drop policy if exists "them hashtag" on public.hashtags;
create policy "them hashtag" on public.hashtags for insert to authenticated with check (public.can('taxonomy:manage'));
drop policy if exists "xoa hashtag" on public.hashtags;
create policy "xoa hashtag" on public.hashtags for delete to authenticated using (public.can('taxonomy:manage'));

grant insert, update on public.channel_posts to authenticated;
drop policy if exists "them ban kenh" on public.channel_posts;
create policy "them ban kenh" on public.channel_posts for insert to authenticated
  with check ((public.can('draft:write') or public.can('distribution:schedule')) and (status <> 'approved' or public.can('content:approve')));
drop policy if exists "sua ban kenh" on public.channel_posts;
create policy "sua ban kenh" on public.channel_posts for update to authenticated
  using (public.can('draft:write') or public.can('distribution:schedule')) with check (status <> 'approved' or public.can('content:approve'));

grant insert, update, delete on public.channel_schedule to authenticated;
drop policy if exists "xep lich" on public.channel_schedule;
create policy "xep lich" on public.channel_schedule for all to authenticated
  using (public.can('distribution:schedule')) with check (public.can('distribution:schedule'));

grant update on public.settings to authenticated;
drop policy if exists "sua cai dat" on public.settings;
create policy "sua cai dat" on public.settings for update to authenticated using (public.can('roles:manage')) with check (public.can('roles:manage'));

-- posts: khách chỉ thấy bài đã đăng và đã tới giờ; không ai ghi thẳng, mọi thay đổi đi qua các hàm ở trên
drop policy if exists "xem bai" on public.posts;
create policy "xem bai" on public.posts for select to anon, authenticated using (published and publish_at <= now());
drop policy if exists "thanh vien xem" on public.posts;
create policy "thanh vien xem" on public.posts for select to authenticated using (public.can('admin:access'));
drop policy if exists "quan tri" on public.posts;
revoke all on public.posts from anon, authenticated;
grant select on public.posts to anon, authenticated;

-- Kho ảnh: chỉ nhận ảnh, tối đa 5 MB
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/webp','image/jpeg','image/png','image/gif'] where id = 'media';
drop policy if exists "tai anh" on storage.objects;
create policy "tai anh" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.can('draft:write'));
drop policy if exists "xem kho anh" on storage.objects;
create policy "xem kho anh" on storage.objects for select to authenticated using (bucket_id = 'media' and public.can('admin:access'));
drop policy if exists "xoa anh" on storage.objects;
create policy "xoa anh" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.can('media:manage'));

commit;
notify pgrst, 'reload schema';

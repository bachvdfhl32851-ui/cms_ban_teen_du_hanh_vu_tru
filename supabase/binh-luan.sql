-- BÌNH LUẬN CUỐI BÀI: chạy sau nang-cap.sql.
-- Dán toàn bộ file vào Supabase > SQL Editor rồi bấm Run. Chạy lại nhiều lần vẫn an toàn.
-- Độc giả gửi từ web, bình luận nằm chờ, được duyệt trong CMS (mục Bình luận) thì mới hiện trên web.

begin;

create table if not exists public.binh_luan (
  id bigint generated always as identity primary key,
  bai text not null check (length(bai) <= 120),                     -- đường dẫn (slug) của bài
  ten text not null check (length(ten) between 1 and 40),
  noi_dung text not null check (length(noi_dung) between 1 and 500),
  trang_thai text not null default 'cho' check (trang_thai in ('cho','hien','an')),
  tao_luc timestamptz not null default now(),
  xu_ly_luc timestamptz,
  xu_ly_boi uuid references public.members on delete set null
);
create index if not exists binh_luan_bai on public.binh_luan (bai, id desc) where trang_thai = 'hien';

-- Quyền mới “Duyệt bình luận”. Chỉ giao cho Quản trị viên ở lần chạy đầu, để chạy lại không ghi đè quyền đã chỉnh trong CMS.
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.role_perms'::regclass and conname = 'role_perms_perm_check'
    and pg_get_constraintdef(oid) like '%comments:moderate%') then
    alter table public.role_perms drop constraint if exists role_perms_perm_check;
    alter table public.role_perms add constraint role_perms_perm_check check (perm in ('admin:access','draft:write','source:review',
      'content:approve','content:publish','content:edit_any','content:archive','categories:manage','taxonomy:manage','media:manage',
      'analytics:view','distribution:schedule','roles:manage','comments:moderate'));
    insert into public.role_perms (role, perm) values ('admin', 'comments:moderate') on conflict do nothing;
  end if;
end $$;

-- Web gọi hàm này khi độc giả bấm Gửi. Không lưu IP hay thông tin nào khác của độc giả.
create or replace function public.comment_add(p_bai text, p_ten text, p_noi_dung text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t text := btrim(regexp_replace(coalesce(p_ten, ''), '\s+', ' ', 'g'));
  n text := regexp_replace(regexp_replace(coalesce(p_noi_dung, ''), '^\s+|\s+$', '', 'g'), '\n\s*\n\s*', E'\n', 'g');
begin
  if length(t) not between 1 and 40 or length(n) not between 1 and 500 then
    raise exception 'Biệt danh dài tối đa 40 ký tự, bình luận tối đa 500 ký tự.'; end if;
  if p_bai like 'trang:%' or not exists (select 1 from view_keys where key = p_bai)
    and not exists (select 1 from posts where slug = p_bai and published and publish_at <= now()) then
    raise exception 'Không tìm thấy bài này.'; end if;
  -- bấm gửi hai lần thì chỉ nhận một
  if exists (select 1 from binh_luan where bai = p_bai and ten = t and noi_dung = n) then return; end if;
  -- chặn gửi dồn dập làm đầy cơ sở dữ liệu
  if (select count(*) from binh_luan where trang_thai = 'cho') >= 500
    or (select count(*) from binh_luan where tao_luc > now() - interval '1 minute') >= 20 then
    raise exception 'Đang có quá nhiều bình luận chờ duyệt, hãy thử lại sau.'; end if;
  insert into binh_luan (bai, ten, noi_dung) values (p_bai, t, n);
end $$;

create or replace function public.comment_set(p_id bigint, p_to text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform need('admin:access', 'comments:moderate');
  if p_to is null or p_to not in ('hien','an') then raise exception 'Trạng thái bình luận không đúng.'; end if;
  update binh_luan set trang_thai = p_to, xu_ly_luc = now(), xu_ly_boi = auth.uid() where id = p_id;
  if not found then raise exception 'Bình luận này vừa bị xóa.'; end if;
end $$;

create or replace function public.comment_delete(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform need('admin:access', 'comments:moderate');
  delete from binh_luan where id = p_id;
end $$;

-- Phân quyền: khách chỉ đọc được bốn cột của bình luận đã duyệt; không ai ghi thẳng vào bảng.
alter table public.binh_luan enable row level security;
revoke all on public.binh_luan from anon, authenticated;
grant select (id, bai, ten, noi_dung) on public.binh_luan to anon;
grant select on public.binh_luan to authenticated;
drop policy if exists "xem bai da duyet" on public.binh_luan;
create policy "xem bai da duyet" on public.binh_luan for select to anon using (trang_thai = 'hien');
drop policy if exists "nguoi duyet xem" on public.binh_luan;
create policy "nguoi duyet xem" on public.binh_luan for select to authenticated using (public.can('admin:access') and public.can('comments:moderate'));

revoke all on function public.comment_add(text, text, text) from public, anon, authenticated;
revoke all on function public.comment_set(bigint, text) from public, anon, authenticated;
revoke all on function public.comment_delete(bigint) from public, anon, authenticated;
grant execute on function public.comment_add(text, text, text) to anon, authenticated;
grant execute on function public.comment_set(bigint, text) to authenticated;
grant execute on function public.comment_delete(bigint) to authenticated;

commit;
notify pgrst, 'reload schema';

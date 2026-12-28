-- QUAY VỀ CMS CŨ: trả lại quyền ghi thẳng vào bảng posts cho tài khoản trong bảng admins.
-- Không xóa bảng hay bài nào. Lưu ý: CMS cũ không biết hẹn giờ, nên bài đang hẹn giờ vẫn chờ tới giờ mới hiện.
begin;
drop policy if exists "quan tri" on public.posts;
create policy "quan tri" on public.posts for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.posts to authenticated;
drop policy if exists "tai anh" on storage.objects;
create policy "tai anh" on storage.objects for insert with check (bucket_id = 'media' and public.is_admin());
commit;
notify pgrst, 'reload schema';

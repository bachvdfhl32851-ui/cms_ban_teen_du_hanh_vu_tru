create table posts (
  id bigint generated always as identity primary key,
  slug text unique not null,
  section text not null check (section in ('radar','kham-pha','la-ban')),
  tag text not null, title text not null, sapo text not null,
  author text default '', cover text not null, body text not null,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table admins (user_id uuid primary key references auth.users on delete cascade);
alter table posts enable row level security;
alter table admins enable row level security;
create function is_admin() returns boolean language sql security definer set search_path = public
  as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;
create policy "xem bai" on posts for select using (published or is_admin());
create policy "quan tri" on posts for all using (is_admin()) with check (is_admin());
insert into storage.buckets (id, name, public) values ('media','media',true);
create policy "tai anh" on storage.objects for insert with check (bucket_id = 'media' and is_admin());
grant select on public.posts to anon;
grant select, insert, update, delete on public.posts to authenticated;

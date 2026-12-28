// Dựng một Postgres giả lập trong máy (PGlite), có sẵn các phần của Supabase mà file SQL cần.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const sql = (f) => readFileSync(new URL("../supabase/" + f, import.meta.url), "utf8");
export const NGUOI = {
  admin: { id: "00000000-0000-0000-0000-00000000000a", email: "quantri@thu.local" },
  btv: { id: "00000000-0000-0000-0000-00000000000b", email: "bientap@thu.local" },
  tt: { id: "00000000-0000-0000-0000-00000000000c", email: "truyenthong@thu.local" },
  moi: { id: "00000000-0000-0000-0000-00000000000d", email: "nguoimoi@thu.local" },
};

export async function taoCsdl() {
  const db = await PGlite.create();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create schema storage;
    grant usage on schema public, auth, storage to anon, authenticated;
    -- cấu hình rộng nhất mà một dự án Supabase có thể có: bảng và hàm mới tự mở cho mọi người
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id bigint generated always as identity, bucket_id text, name text, created_at timestamptz default now());
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;`);
  await db.exec(sql("ban-dau.sql"));
  await db.query("insert into auth.users values ($1,$2),($3,$4)", [NGUOI.admin.id, NGUOI.admin.email, NGUOI.btv.id, NGUOI.btv.email]);
  await db.query("insert into admins values ($1)", [NGUOI.admin.id]);
  return db;
}
export const nangCap = async (db) => { await db.exec(sql("nang-cap.sql")); await db.exec(sql("binh-luan.sql")); };
export const quayLai = (db) => db.exec(sql("quay-lai.sql"));

// Chạy truy vấn với tư cách một người (null = khách), đúng cách Supabase làm.
export const voiVai = (db, uid, fn) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.sub', $1, true)", [uid || ""]);
  await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
  return fn(tx);
});

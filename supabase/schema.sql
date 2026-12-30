-- =============================================================================
-- GOGI HOUSE VÕ THỊ SÁU - YEAR END PARTY
-- Supabase Schema & Realtime Configuration (public.participants)
-- =============================================================================

-- 1. Tạo bảng public.participants đúng 5 cột chuẩn theo docs/skill.md
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  avatar_url text not null,
  device_fingerprint text not null,
  created_at timestamptz not null default now(),
  constraint participants_device_fingerprint_key unique (device_fingerprint),
  constraint participants_name_length_chk check (char_length(trim(name)) between 1 and 60),
  constraint participants_avatar_size_chk check (char_length(avatar_url) <= 150000)
);

-- Index phục vụ sắp xếp thời gian thực và kiểm tra fingerprint nhanh
create index if not exists idx_participants_created_at
  on public.participants (created_at asc);

-- 2. Bật Row Level Security (RLS) với chính sách an toàn cho sự kiện nội bộ
alter table public.participants enable row level security;

drop policy if exists "Allow public read participants" on public.participants;
create policy "Allow public read participants"
  on public.participants
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert participants" on public.participants;
create policy "Allow public insert participants"
  on public.participants
  for insert
  to anon, authenticated
  with check (true);

-- Chỉ cho phép xóa các bản ghi dữ liệu test (demo-guest-%) từ Control Dock
drop policy if exists "Allow delete demo participants" on public.participants;
create policy "Allow delete demo participants"
  on public.participants
  for delete
  to anon, authenticated
  using (device_fingerprint like 'demo-guest-%');

-- 3. Kích hoạt Supabase Realtime cho bảng public.participants
alter table public.participants replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;
end $$;

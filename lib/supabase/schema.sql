-- lib/supabase/schema.sql
-- Supabase 대시보드 SQL Editor에서 실행

-- 1. profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nickname text,
  provider text check (provider in ('google', 'kakao')),
  plan text default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz default now()
);

alter table profiles enable row level security;
create policy "Users can read own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- Auth 가입 시 자동 프로필 생성
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_app_meta_data->>'provider', 'email')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. usage_logs (rate limiting)
create table if not exists usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  ip_address text not null,
  used_at date default current_date,
  created_at timestamptz default now()
);

alter table usage_logs enable row level security;

-- 3. cache (24h TTL)
create table if not exists cache (
  id uuid primary key default gen_random_uuid(),
  input_hash text unique not null,
  response jsonb not null,
  created_at timestamptz default now(),
  expires_at timestamptz default (now() + interval '24 hours')
);

alter table cache enable row level security;
create index idx_cache_expires_at on cache(expires_at);
create index idx_cache_input_hash on cache(input_hash);

-- 4. saved_replies
create table if not exists saved_replies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  message text not null,
  reply text not null,
  relation text not null check (relation in ('work', 'romance', 'family')),
  tone text not null check (tone in ('soft', 'firm', 'humor', 'professional')),
  created_at timestamptz default now()
);

alter table saved_replies enable row level security;
create policy "Users can read own replies" on saved_replies for select using (auth.uid() = user_id);
create policy "Users can insert own replies" on saved_replies for insert with check (auth.uid() = user_id);
create policy "Users can delete own replies" on saved_replies for delete using (auth.uid() = user_id);

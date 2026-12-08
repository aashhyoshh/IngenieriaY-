-- Ingeniería y +: authenticated profiles, editorial content and row-level access.
-- Apply this migration from the Supabase SQL Editor as the project owner.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default 'Lector',
  bio text not null default '',
  role text not null default 'reader' check (role in ('reader', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'reader' check (role in ('reader', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.magazines (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique,
  description text not null default '',
  topic text not null default 'Ciencia',
  issue_number integer,
  cover_url text,
  pdf_path text not null unique,
  page_count integer check (page_count is null or page_count > 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  magazine_id uuid references public.magazines (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default 'Lector',
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  status text not null default 'visible' check (status in ('visible', 'hidden')),
  created_at timestamptz not null default now()
);

create table if not exists public.magazine_likes (
  user_id uuid not null references auth.users (id) on delete cascade,
  magazine_id uuid not null references public.magazines (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, magazine_id)
);

create index if not exists magazines_publication_order_idx
  on public.magazines (status, published_at desc);
create index if not exists comments_magazine_order_idx
  on public.comments (magazine_id, created_at desc);
create index if not exists comments_author_order_idx
  on public.comments (author_id, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles as roles
    where roles.user_id = (select auth.uid())
      and roles.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.touch_updated_at() from public, anon, authenticated;

drop trigger if exists touch_profile_updated_at on public.profiles;
create trigger touch_profile_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists touch_magazine_updated_at on public.magazines;
create trigger touch_magazine_updated_at
before update on public.magazines
for each row execute function public.touch_updated_at();

create or replace function public.sync_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set role = new.role, updated_at = now()
  where id = new.user_id;
  return new;
end;
$$;

revoke all on function public.sync_profile_role() from public, anon, authenticated;

drop trigger if exists sync_profile_role_after_role_change on public.user_roles;
create trigger sync_profile_role_after_role_change
after insert or update of role on public.user_roles
for each row execute function public.sync_profile_role();

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
begin
  profile_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Lector'
  );

  insert into public.profiles (id, email, display_name)
  values (new.id, coalesce(new.email, ''), profile_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'reader')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.create_profile_for_auth_user() from public, anon, authenticated;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
after insert on auth.users
for each row execute function public.create_profile_for_auth_user();

-- Backfill accounts created before this migration was applied.
insert into public.profiles (id, email, display_name)
select
  auth_user.id,
  coalesce(auth_user.email, ''),
  coalesce(
    nullif(btrim(auth_user.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(auth_user.email, ''), '@', 1), ''),
    'Lector'
  )
from auth.users as auth_user
on conflict (id) do nothing;

insert into public.user_roles (user_id, role)
select auth_user.id, 'reader'
from auth.users as auth_user
on conflict (user_id) do nothing;

update public.profiles as profile
set role = roles.role
from public.user_roles as roles
where profile.id = roles.user_id
  and profile.role is distinct from roles.role;

create or replace function public.set_comment_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.author_id := (select auth.uid());
  select coalesce(profile.display_name, 'Lector')
  into new.author_name
  from public.profiles as profile
  where profile.id = new.author_id;
  new.author_name := coalesce(new.author_name, 'Lector');
  return new;
end;
$$;

revoke all on function public.set_comment_author() from public, anon, authenticated;

drop trigger if exists set_comment_author_before_insert on public.comments;
create trigger set_comment_author_before_insert
before insert on public.comments
for each row execute function public.set_comment_author();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.magazines enable row level security;
alter table public.comments enable row level security;
alter table public.magazine_likes enable row level security;

drop policy if exists "Profiles are visible to their owner and admins" on public.profiles;
create policy "Profiles are visible to their owner and admins"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Members update their own profile fields" on public.profiles;
create policy "Members update their own profile fields"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Users can read their own role" on public.user_roles;
create policy "Users can read their own role"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Published magazines are readable" on public.magazines;
create policy "Published magazines are readable"
on public.magazines for select to anon, authenticated
using (status = 'published' or (select public.is_admin()));

drop policy if exists "Admins create magazines" on public.magazines;
create policy "Admins create magazines"
on public.magazines for insert to authenticated
with check ((select public.is_admin()) and created_by = (select auth.uid()));

drop policy if exists "Admins update magazines" on public.magazines;
create policy "Admins update magazines"
on public.magazines for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins delete magazines" on public.magazines;
create policy "Admins delete magazines"
on public.magazines for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Visible comments can be read" on public.comments;
create policy "Visible comments can be read"
on public.comments for select to anon, authenticated
using (
  (select public.is_admin())
  or author_id = (select auth.uid())
  or (
    status = 'visible'
    and (
      magazine_id is null
      or exists (
        select 1 from public.magazines as magazine
        where magazine.id = comments.magazine_id
          and magazine.status = 'published'
      )
    )
  )
);

drop policy if exists "Members comment on published content" on public.comments;
create policy "Members comment on published content"
on public.comments for insert to authenticated
with check (
  author_id = (select auth.uid())
  and status = 'visible'
  and (
    magazine_id is null
    or exists (
      select 1 from public.magazines as magazine
      where magazine.id = comments.magazine_id
        and magazine.status = 'published'
    )
  )
);

drop policy if exists "Admins moderate comments" on public.comments;
create policy "Admins moderate comments"
on public.comments for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Authors and admins delete comments" on public.comments;
create policy "Authors and admins delete comments"
on public.comments for delete to authenticated
using (author_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Members read their own likes" on public.magazine_likes;
create policy "Members read their own likes"
on public.magazine_likes for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Members like published magazines" on public.magazine_likes;
create policy "Members like published magazines"
on public.magazine_likes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.magazines as magazine
    where magazine.id = magazine_likes.magazine_id
      and magazine.status = 'published'
  )
);

drop policy if exists "Members remove their own likes" on public.magazine_likes;
create policy "Members remove their own likes"
on public.magazine_likes for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.profiles, public.user_roles, public.magazines,
  public.comments, public.magazine_likes from anon, authenticated;
grant select on public.magazines, public.comments to anon, authenticated;
grant select on public.profiles, public.user_roles to authenticated;
-- The helper runs with the caller's privileges; anon gets no user_roles rows
-- because RLS has no anonymous select policy, but needs table privilege so
-- its result can safely be false in public-content policies.
grant select on public.user_roles to anon;
grant update (display_name, bio) on public.profiles to authenticated;
grant insert, update, delete on public.magazines to authenticated;
grant insert, update, delete on public.comments to authenticated;
grant select, insert, delete on public.magazine_likes to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('magazine-pdfs', 'magazine-pdfs', false, 52428800, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

drop policy if exists "Published magazine PDFs are readable" on storage.objects;
create policy "Published magazine PDFs are readable"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'magazine-pdfs'
  and (
    (select public.is_admin())
    or exists (
      select 1 from public.magazines as magazine
      where magazine.pdf_path = storage.objects.name
        and magazine.status = 'published'
    )
  )
);

drop policy if exists "Admins upload magazine PDFs" on storage.objects;
create policy "Admins upload magazine PDFs"
on storage.objects for insert to authenticated
with check (bucket_id = 'magazine-pdfs' and (select public.is_admin()));

drop policy if exists "Admins update magazine PDFs" on storage.objects;
create policy "Admins update magazine PDFs"
on storage.objects for update to authenticated
using (bucket_id = 'magazine-pdfs' and (select public.is_admin()))
with check (bucket_id = 'magazine-pdfs' and (select public.is_admin()));

drop policy if exists "Admins delete magazine PDFs" on storage.objects;
create policy "Admins delete magazine PDFs"
on storage.objects for delete to authenticated
using (bucket_id = 'magazine-pdfs' and (select public.is_admin()));

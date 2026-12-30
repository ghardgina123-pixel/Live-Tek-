-- Substitutos locais mínimos dos esquemas geridos; só para o cluster descartável.
create role supabase_admin; create role supabase_auth_admin; create role anon; create role authenticated; create role service_role bypassrls; create role authenticator login noinherit;
grant anon, authenticated, service_role to authenticator;
create schema auth; create schema extensions; create schema storage; create schema realtime;
create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select nullif(current_setting('test.role',true),'')$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;
alter table storage.objects enable row level security;
grant usage on schema auth, extensions, storage, public to anon, authenticated, service_role;
grant all on storage.objects to authenticated, service_role;

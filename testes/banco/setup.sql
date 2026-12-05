drop schema if exists public cascade; create schema public;
drop schema if exists auth cascade; create schema auth;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
grant usage on schema public to anon, authenticated; grant usage on schema auth to anon, authenticated;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim', true), ''), nullif(current_setting('request.jwt.claims', true), ''))::jsonb $$;
grant execute on function auth.jwt() to anon, authenticated;
create extension if not exists pgcrypto;
create table igrejas (id uuid primary key default gen_random_uuid(), nome text not null unique, criado_em timestamptz not null default now());
insert into igrejas (nome) values ('ICNV Rocha Miranda');
create table usuarios_autorizados (email text primary key check (email = lower(email)), igreja_id uuid not null references igrejas(id), nome text not null, papel text not null default 'leitura' check (papel in ('admin','lancador','leitura')), ativo boolean not null default true, criado_em timestamptz not null default now());
alter table usuarios_autorizados enable row level security;
insert into usuarios_autorizados (email, igreja_id, nome, papel) select v.e, i.id, v.n, v.p from igrejas i cross join (values ('admin@x.com','Admin','admin'),('lanc@x.com','Lancador','lancador'),('leitor@x.com','Leitor','leitura'),('inativo@x.com','Inativo','admin')) v(e,n,p);
update usuarios_autorizados set ativo=false where email='inativo@x.com';
create or replace function igreja_do_usuario() returns uuid language sql stable security definer set search_path = public as $$
  select igreja_id from usuarios_autorizados where ativo and email = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1 $$;
revoke all on function igreja_do_usuario() from public; grant execute on function igreja_do_usuario() to authenticated;

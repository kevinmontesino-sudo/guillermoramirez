-- Tablas de contacto de la web: consultas (formulario de /sistemas) y
-- suscriptores (descarga de la guía). Pegar en Supabase -> SQL Editor -> Run.
-- Es seguro correrlo más de una vez: no pisa datos existentes.
-- Incluye las columnas de "origen" (de qué anuncio vino cada contacto).

create table if not exists consultas (
  id bigint generated always as identity primary key,
  nombre text not null,
  empresa text,
  email text not null,
  mensaje text not null,
  atendida boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists suscriptores (
  id bigint generated always as identity primary key,
  email text not null,
  recurso text,
  created_at timestamptz not null default now()
);

-- Origen de cada contacto (UTMs, clics de anuncios, página de entrada)
alter table consultas add column if not exists utm_source text;
alter table consultas add column if not exists utm_medium text;
alter table consultas add column if not exists utm_campaign text;
alter table consultas add column if not exists utm_content text;
alter table consultas add column if not exists utm_term text;
alter table consultas add column if not exists fbclid text;
alter table consultas add column if not exists gclid text;
alter table consultas add column if not exists pagina_entrada text;
alter table consultas add column if not exists referente text;

alter table suscriptores add column if not exists utm_source text;
alter table suscriptores add column if not exists utm_medium text;
alter table suscriptores add column if not exists utm_campaign text;
alter table suscriptores add column if not exists utm_content text;
alter table suscriptores add column if not exists utm_term text;
alter table suscriptores add column if not exists fbclid text;
alter table suscriptores add column if not exists gclid text;
alter table suscriptores add column if not exists pagina_entrada text;
alter table suscriptores add column if not exists referente text;

-- Seguridad: cualquiera puede ENVIAR (con límites), solo el equipo (logueado) puede LEER y editar.
-- IMPORTANTE: en Supabase -> Authentication -> Sign In / Providers, desactivá
-- "Allow new users to sign up". Si no, cualquiera podría crearse una cuenta y leer los datos.
alter table consultas enable row level security;
alter table suscriptores enable row level security;

drop policy if exists "Cualquiera envía consultas" on consultas;
create policy "Cualquiera envía consultas" on consultas
  for insert with check (
    atendida = false
    and char_length(nombre) between 1 and 120
    and char_length(email) between 5 and 200
    and char_length(mensaje) between 1 and 3000
    and (empresa is null or char_length(empresa) <= 200)
  );
drop policy if exists "Equipo gestiona consultas" on consultas;
create policy "Equipo gestiona consultas" on consultas
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Cualquiera se suscribe" on suscriptores;
create policy "Cualquiera se suscribe" on suscriptores
  for insert with check (
    char_length(email) between 5 and 200
    and (recurso is null or char_length(recurso) <= 200)
  );
drop policy if exists "Equipo gestiona suscriptores" on suscriptores;
create policy "Equipo gestiona suscriptores" on suscriptores
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Los datos de origen tampoco pueden ser enormes
alter table consultas drop constraint if exists consultas_origen_largo;
alter table consultas add constraint consultas_origen_largo check (
  coalesce(char_length(utm_source),0) <= 200 and coalesce(char_length(utm_medium),0) <= 200
  and coalesce(char_length(utm_campaign),0) <= 200 and coalesce(char_length(utm_content),0) <= 200
  and coalesce(char_length(utm_term),0) <= 200 and coalesce(char_length(fbclid),0) <= 300
  and coalesce(char_length(gclid),0) <= 300 and coalesce(char_length(pagina_entrada),0) <= 300
  and coalesce(char_length(referente),0) <= 300
);
alter table suscriptores drop constraint if exists suscriptores_origen_largo;
alter table suscriptores add constraint suscriptores_origen_largo check (
  coalesce(char_length(utm_source),0) <= 200 and coalesce(char_length(utm_medium),0) <= 200
  and coalesce(char_length(utm_campaign),0) <= 200 and coalesce(char_length(utm_content),0) <= 200
  and coalesce(char_length(utm_term),0) <= 200 and coalesce(char_length(fbclid),0) <= 300
  and coalesce(char_length(gclid),0) <= 300 and coalesce(char_length(pagina_entrada),0) <= 300
  and coalesce(char_length(referente),0) <= 300
);

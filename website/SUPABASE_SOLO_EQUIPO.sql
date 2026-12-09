-- OPCIONAL, segunda capa de seguridad (la primera es cerrar el registro).
-- Deja que SOLO los mails del equipo puedan leer consultas y suscriptores y
-- editar recursos y descargables. Aunque alguien lograra crear una cuenta,
-- no vería ni cambiaría nada.
--
-- ANTES DE CORRER: cambiá los dos mails de abajo por los del equipo (los
-- mismos con los que entrás a /admin). Si te equivocás de mail te quedás
-- sin acceso al panel; se arregla volviendo a correr esto con el mail bueno.
-- Pegar en Supabase -> SQL Editor -> Run.

create or replace function public.es_equipo() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') in (
    'CAMBIAR-ESTE-MAIL@ejemplo.com',
    'CAMBIAR-OTRO-MAIL@ejemplo.com'
  )
$$;

-- Quita las reglas viejas de estas cuatro tablas y deja solo las siguientes.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('consultas','suscriptores','recursos','descargables')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table consultas    enable row level security;
alter table suscriptores enable row level security;
alter table recursos     enable row level security;
alter table descargables enable row level security;

-- Cualquiera puede ENVIAR una consulta o suscribirse (con límites)
create policy "enviar consulta" on consultas for insert with check (
  atendida = false
  and char_length(nombre) between 1 and 120
  and char_length(email) between 5 and 200
  and char_length(mensaje) between 1 and 3000
  and (empresa is null or char_length(empresa) <= 200)
);
create policy "suscribirse" on suscriptores for insert with check (
  char_length(email) between 5 and 200
  and (recurso is null or char_length(recurso) <= 200)
);

-- Todos pueden VER los recursos y la guía activa (es lo público de la web)
create policy "ver recursos" on recursos for select using (true);
create policy "ver guia activa" on descargables for select using (activo = true);

-- Solo el equipo puede leer y cambiar todo lo demás
create policy "equipo consultas"    on consultas    for all using (public.es_equipo()) with check (public.es_equipo());
create policy "equipo suscriptores" on suscriptores for all using (public.es_equipo()) with check (public.es_equipo());
create policy "equipo recursos"     on recursos     for all using (public.es_equipo()) with check (public.es_equipo());
create policy "equipo descargables" on descargables for all using (public.es_equipo()) with check (public.es_equipo());

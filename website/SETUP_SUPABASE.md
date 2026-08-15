# Configurar el panel de admin (Supabase)

Guía paso a paso para dejar funcionando `/admin`. Son 15-20 minutos, una sola vez.

## 1. Crear la cuenta y el proyecto

1. Andá a [supabase.com](https://supabase.com) y creá una cuenta (podés entrar con GitHub o Google).
2. "New project". Ponele un nombre (ej. `guillermo-ramirez-web`), elegí una contraseña de base de datos (guardala en algún lado, no la vas a necesitar de nuevo pero por las dudas) y la región más cercana (South America si está disponible).
3. Esperá 1-2 minutos a que el proyecto termine de crearse.

## 2. Crear la tabla de recursos

En el menú lateral, andá a **SQL Editor** → **New query**, pegá esto y ejecutalo (botón Run):

```sql
create table recursos (
  id text primary key,
  titulo text not null,
  problema text not null,
  categoria text not null,
  tiempo text,
  herramienta text,
  reel text,
  prompt text not null,
  como_usarlo text,
  created_at timestamptz default now()
);

alter table recursos enable row level security;

create policy "Lectura pública" on recursos
  for select using (true);

create policy "Escritura solo logueados" on recursos
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
```

Esto crea la tabla y dos reglas: cualquiera puede **leer** los recursos (para que se vean en `/recursos`), pero solo alguien logueado puede **crear, editar o borrar** (para que funcione `/admin`).

## 3. Crear el usuario del equipo

Menú lateral → **Authentication** → **Users** → **Add user** → **Create new user**.

Cargá un mail y una contraseña para el equipo (puede ser uno solo compartido, o uno por persona si preferís — repetí este paso por cada uno). Tildá "Auto Confirm User" si aparece la opción, así no hace falta confirmar por mail.

Con ese mail y esa contraseña se entra en `tusitio.com/admin`.

## 4. Conectar el sitio con Supabase

Menú lateral → **Project Settings** → **API**. Ahí vas a ver dos datos:

- **Project URL**
- **anon public** key (una clave larga)

En tu compu, dentro de la carpeta `website/`:

```
cp .env.example .env.local
```

Abrí `.env.local` y completá:

```
VITE_SUPABASE_URL=el project url que copiaste
VITE_SUPABASE_ANON_KEY=la anon key que copiaste
```

Guardá el archivo. Si tenías `npm run dev` corriendo, reiniciálo (Ctrl+C y de nuevo `npm run dev`).

Probá entrar a `localhost:5174/admin` (o el puerto que uses) con el mail y contraseña del paso 3.

## 5. Repetir en Vercel (para que funcione en el sitio real)

Vercel no lee tu `.env.local` — hay que cargar las mismas dos variables ahí también.

En [vercel.com](https://vercel.com), entrá al proyecto → **Settings** → **Environment Variables**, y agregá las mismas dos:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Después hacé un nuevo deploy (un `git push` alcanza, o el botón "Redeploy" en Vercel) para que tome las variables nuevas.

## Cómo se usa después de configurado

- `/recursos` — la página pública, la ve cualquiera.
- `/admin` — el panel. No está linkeado en ningún menú del sitio a propósito, se entra escribiendo la URL directamente. Ahí cargás, editás o borrás recursos con un formulario, y aparecen en `/recursos` al instante, sin tocar código ni redeployar.

Si algún día Supabase no está configurado o falla la conexión, `/recursos` no se rompe: muestra los recursos que están escritos en `src/data/recursos.js` como respaldo.

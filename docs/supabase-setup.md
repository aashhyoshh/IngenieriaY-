# Configuración de Supabase

La aplicación está preparada para el proyecto `pcbzgfynswifdxpzuroy`. Completa estos pasos en el dashboard del proyecto antes de habilitar producción.

## 1. Crear las tablas y políticas

En Supabase abre **SQL Editor**, crea una consulta, copia el contenido completo de `supabase/migrations/20261208010000_magazine_auth_and_roles.sql`, ejecútalo y confirma que finalice sin errores. La migración crea las tablas, el bucket privado `magazine-pdfs`, los perfiles automáticos al registrarse y las políticas RLS para lectores y admins.

## 2. Configurar el cliente

En **Project Settings → API Keys**, copia la URL del proyecto y su clave publicable. La clave publicable puede estar en el cliente; no uses la clave `service_role`.

En desarrollo, copia `.env.example` a `.env.local` y establece:

```dotenv
VITE_SUPABASE_URL=https://pcbzgfynswifdxpzuroy.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

En Vercel agrega ambas variables a **Settings → Environment Variables** para Production y Preview, y vuelve a desplegar.

## 3. Ajustar autenticación por correo

En **Authentication → URL Configuration**, agrega `https://ingenieria-y.vercel.app` como URL del sitio y permite las rutas de confirmación/redirección de esa aplicación. Configura el proveedor Email según el flujo de confirmación que quieras ofrecer.

## 4. Crear el primer admin

Primero registra la cuenta normalmente desde la web y confirma el correo si el proyecto lo solicita. Luego ejecuta esta consulta en SQL Editor, sustituyendo el correo:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('admin@ejemplo.com')
on conflict (user_id)
do update set role = excluded.role;
```

La dirección debe corresponder a una cuenta ya registrada. Cierra sesión y vuelve a entrar para cargar el nuevo rol. El trigger sincroniza el rol visible en el perfil. Para devolver permisos de lector, cambia `'admin'` por `'reader'` en la consulta.

La aplicación no permite elevar roles desde el navegador; la migración tampoco incluye una cuenta inicial ni crea publicaciones de ejemplo.

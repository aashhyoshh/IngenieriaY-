# Ingeniería y +

Plataforma editorial en React, Vite y Supabase. Incluye autenticación real, roles protegidos con Row Level Security, gestión editorial privada, almacenamiento de PDF y lectura en línea. El catálogo no incluye revistas ni cuentas de prueba.

## Desarrollo local

```sh
npm ci
```

Copia `.env.example` a `.env.local` y configura las variables descritas en [Configuración de Supabase](docs/supabase-setup.md). Después ejecuta:

```sh
npm run dev
npm run build
```

## Permisos

- Las personas sin cuenta pueden leer revistas publicadas y comentarios visibles.
- Las cuentas nuevas reciben el rol `reader`; pueden dar y quitar me gusta, comentar y compartir.
- Solo `admin` puede subir, editar, publicar y eliminar revistas, además de moderar comentarios y consultar el directorio de cuentas.
- Los PDF viven en un bucket privado. El lector genera enlaces temporales y las políticas de Storage comprueban el rol y el estado publicado.
- El navegador nunca asigna roles. La promoción a administrador se hace desde el SQL Editor de Supabase.

La migración está en `supabase/migrations/20261208010000_magazine_auth_and_roles.sql`. Debe aplicarse en el proyecto Supabase antes de habilitar cuentas y contenido.

## Despliegue en Vercel

Configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en las variables de entorno del proyecto para Preview y Production, aplica la migración y vuelve a desplegar. La clave publicable está diseñada para el cliente y las políticas RLS protegen los datos. **No** agregues `service_role` ni otra clave secreta a variables `VITE_*`.

`vercel.json` configura la compilación con Vite y el fallback de rutas SPA. La conexión de GitHub con Vercel puede desplegar cada actualización de `main`.

## Identidad visual

La interfaz combina las paletas Coastal Blues y Deep Sea Blue, cuyos PDF de referencia se conservan en `docs/brand/palettes/`. Los colores se definen como variables CSS en `src/styles.css`. El favicon y la portada social usan la marca Ingeniería y +.

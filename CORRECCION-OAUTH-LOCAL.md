# Corrección de retorno Google OAuth (Live Server)

- El botón Google de la versión HTML ahora solicita como `redirectTo` la URL completa `owner-dashboard.html`, no la raíz ni la página de inicio.
- En Live Server puerto 5500, el código normaliza `localhost` a `127.0.0.1` para evitar que el navegador vuelva a un host distinto.
- El registro por correo también usa el mismo destino para la confirmación.
- La capa Supabase HTML ya tiene `detectSessionInUrl: true` y PKCE; al abrir el panel, Supabase intercambia el `code` y recupera la sesión.

## Configuración manual que no puede hacerse desde el ZIP

En Supabase → Authentication → URL Configuration:

**Site URL**

`http://127.0.0.1:5500`

**Redirect URLs**

`http://127.0.0.1:5500/**`

`http://localhost:5500/**`

En Supabase → Authentication → Sign In / Providers → Google, el proveedor debe estar habilitado y tener el Client ID y Client Secret configurados. El Client Secret nunca se incluye en este ZIP.

Inicia Live Server desde la carpeta raíz y abre `http://127.0.0.1:5500/login.html`. Mantén el servidor activo mientras completas Google OAuth.

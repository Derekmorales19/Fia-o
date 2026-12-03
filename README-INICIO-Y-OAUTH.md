# FIA'O — Paquete con autenticación Supabase y Google

## Qué queda configurado en este paquete

- La versión HTML usa `asset/js/supabase-config.js` con el Project URL y la Publishable Key pública del proyecto FIA'O.
- La versión React/Vite/Android usa `funcionalidad/.env.local` con las mismas credenciales públicas.
- El acceso Google web utiliza el proveedor Google de Supabase.
- En Android, Google también se autentica mediante el navegador del sistema y vuelve a la aplicación con `com.fiao.panama://auth`; el Client Secret no se incluye en la app.
- El esquema SQL completo está en `supabase/SETUP_COMPLETO.sql` y coincide con el archivo SQL entregado por el propietario.

## Seguridad importante

El ZIP no contiene Google Client Secret, `service_role`, claves secretas ni contraseña de base de datos. El Client Secret de Google debe guardarse únicamente en Supabase → Authentication → Sign In / Providers → Google. La Publishable Key que aparece en el cliente es pública por diseño; la protección de datos depende de las políticas RLS del SQL.

Google OAuth autentica la identidad, pero no debe usarse como mecanismo para otorgar privilegios administrativos. Los permisos reales deben mantenerse en la base de datos y sus políticas.

## Verificaciones de Supabase Dashboard

En Authentication → URL Configuration → Redirect URLs, comprueba que estén permitidas las direcciones que realmente utilizarás:

- `http://localhost:8080/**` (servidor local para HTML)
- `http://localhost:5173/**` (Vite local, si usas ese puerto)
- `http://127.0.0.1:5500/**`
- `http://localhost:5500/**`
- El dominio HTTPS real de producción, con `/**`
- `com.fiao.panama://auth` (retorno de OAuth en Android)

En Google Cloud Console, el OAuth Client de tipo Web debe tener este URI de redirección autorizado:

`https://evysqyhsqrajomnqfdow.supabase.co/auth/v1/callback`

En Supabase, Google debe estar habilitado y tener guardados el Client ID y Client Secret del mismo cliente OAuth Web.

## Base de datos

El SQL está incluido, pero no se ejecuta automáticamente desde el ZIP. Si la base de datos está vacía, abre Supabase → SQL Editor y ejecuta `supabase/SETUP_COMPLETO.sql`. Si ya existen tablas o datos reales, primero exporta/respáldalos y revisa el esquema antes de ejecutar el script: no lo ejecutes a ciegas sobre una base con información importante.

## Ejecutar la versión HTML

Inicia sesión desde `http://127.0.0.1:5500/login.html` (no desde una pestaña antigua abierta en `localhost`). El botón Google devuelve explícitamente a `http://127.0.0.1:5500/owner-dashboard.html`; Supabase JS procesa el parámetro `code` y restaura la sesión al cargar el panel. Mantén Live Server encendido durante todo el proceso.


Abre la carpeta raíz del proyecto con VS Code y sirve los archivos por HTTP (no uses `file://`). Por ejemplo, desde la carpeta raíz:

```bash
python -m http.server 8080
```

Después abre `http://localhost:8080/index.html`.

## Ejecutar la versión React

```bash
cd funcionalidad
npm install
npm run dev
```

El archivo `funcionalidad/.env.local` ya está incluido para el entorno local. Para Android, compila desde `funcionalidad` con el script de Android definido en `package.json`; si cambias las variables, vuelve a compilar para que queden dentro del APK.

## Alcance de las pruebas

La suite automatizada del proyecto React pasó: 73 pruebas, 0 fallos. No se pudo validar un inicio de sesión real contra Google/Supabase desde este entorno, porque requiere que el proveedor esté activo en el dashboard, las URLs estén permitidas y se pruebe con una cuenta real.

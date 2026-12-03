# Publicar FIA'O en GitHub Pages

Esta entrega publica la **versión HTML** que está en la raíz del proyecto. La carpeta `funcionalidad/` (React/Vite) se conserva como referencia y no es la versión que este flujo publica.

## 1. Subir los archivos al repositorio

1. Descomprime el ZIP.
2. Sube el contenido de la carpeta `Fia-o-main` a la raíz de tu repositorio de GitHub.
3. Asegúrate de subir también `.github/workflows/pages.yml` (GitHub no muestra carpetas ocultas en algunos selectores; verifica que el archivo esté en el repositorio).
4. Haz commit en la rama `main`.

El flujo de GitHub Actions prepara `dist/` y publica únicamente:
- Las páginas `.html` de la raíz.
- `asset/` (CSS, JavaScript e imágenes).
- `supabase/` (SQL/documentación del esquema).
- `.nojekyll`.

No publica `funcionalidad/`, `backup/` ni los ZIP auxiliares.

## 2. Activar GitHub Pages

En el repositorio:
1. Abre **Settings → Pages**.
2. En **Build and deployment → Source**, selecciona **GitHub Actions**.
3. Ve a **Actions** y espera a que termine el flujo **Deploy FIA'O to GitHub Pages**.
4. La URL tendrá esta forma: `https://USUARIO.github.io/REPOSITORIO/`.

No selecciones "Deploy from a branch" para este flujo; usa GitHub Actions.

## 3. Supabase: permitir el dominio de GitHub Pages

La configuración pública de esta versión ya apunta al proyecto grupal `Fiao_2_Derek_Grupal`. No cambies la URL ni la clave pública por las del proyecto FIA'O normal.

En el proyecto grupal, abre **Authentication → URL Configuration** y configura:

- **Site URL:** `https://USUARIO.github.io/REPOSITORIO/`
- **Redirect URLs:** añade `https://USUARIO.github.io/REPOSITORIO/**`

Sustituye `USUARIO` y `REPOSITORIO` por los valores reales de tu repositorio. Conserva también cualquier URL local que uses para pruebas.

Para Google OAuth:
1. En **Supabase → Authentication → Providers → Google**, habilita Google y configura el Client ID y Client Secret.
2. En Google Cloud Console, la URI de redirección autorizada del proveedor debe ser la callback de Supabase: `https://evysqyhsqrajomnqfdow.supabase.co/auth/v1/callback`.
3. En Supabase, la URL de Pages debe estar permitida como se indica arriba.

Nunca publiques el Google Client Secret, una `service_role` key ni una clave secreta en archivos del navegador. La clave `publishable`/anon es pública y está sujeta a RLS.

## 4. Comprobar la publicación

Después de que Actions termine:
- Abre la URL de Pages.
- Prueba `login.html`, `register.html` y las páginas del propietario.
- Prueba inicio/cierre de sesión, recuperación de contraseña y Google OAuth.
- Comprueba que las imágenes, estilos y scripts carguen sin errores (F12 → Console y Network).

GitHub Pages es hosting estático: no ejecuta Node, PHP ni funciones de servidor. FIA'O usa Supabase como backend remoto.

## 5. Si no aparece la página

- Comprueba que `Settings → Pages → Source` esté en **GitHub Actions**.
- Comprueba que el workflow haya terminado en verde en **Actions**.
- Verifica que el workflow esté en `.github/workflows/pages.yml` de la rama `main`.
- Espera unos minutos y vuelve a cargar sin caché.

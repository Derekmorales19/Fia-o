# FIA'O — Puesta en marcha de la versión HTML

Esta versión conserva las páginas HTML y sus JavaScript clásicos. No se ejecuta desde `funcionalidad/` y no requiere compilar React/Vite.

## 1. Abrir la carpeta correcta

Descomprime el ZIP y abre la carpeta raíz `Fia-o-main/` (la que contiene `index.html`, `login.html`, `asset/` y `supabase/`). No abras `funcionalidad/` para utilizar la aplicación HTML.

## 2. Colocar las credenciales públicas

Edita `asset/js/supabase-config.js` y completa únicamente estos dos valores:

```js
window.FIAO_SUPABASE_CONFIG = {
  url: 'https://TU-PROJECT-REF.supabase.co',
  publishableKey: 'sb_publishable_TU_CLAVE_PUBLICA'
};
```

- `url`: Project URL que aparece en Supabase, en la configuración/API del proyecto.
- `publishableKey`: Publishable key pública del proyecto (`sb_publishable_...`). También es compatible con la clave pública heredada `anon` si el proyecto todavía la muestra; en ese caso se pega en el mismo campo `publishableKey`.
- **Nunca pegues `service_role`, `secret`, una contraseña de base de datos ni otra clave privada en este archivo.** El archivo se entrega sin credenciales.

## 3. Crear las tablas y funciones

En el panel del proyecto nuevo de Supabase:

1. Abre **SQL Editor**.
2. Crea una consulta nueva.
3. Copia y ejecuta el contenido completo de `supabase/SETUP_COMPLETO.sql` una sola vez.
4. Comprueba que el editor termine sin errores.

Ese archivo incorpora el esquema de `funcionalidad/supabase/schema.sql`, las tres migraciones originales y las extensiones requeridas por la interfaz HTML (asignaciones FIFO, RPC de pago/fiado/venta, historial de inventario, columnas de perfil y Storage). No ejecutes por separado las migraciones antiguas después del setup completo.

## 4. Configurar Auth en Supabase

En **Authentication → URL Configuration**:

- Para pruebas locales, establece `Site URL` en `http://localhost:8080`.
- Añade `http://localhost:8080/**` a `Redirect URLs`.
- Para producción, agrega también el dominio HTTPS real de la aplicación, por ejemplo `https://tu-dominio.example` y `https://tu-dominio.example/**`; cambia `Site URL` al dominio principal de producción.

En **Authentication → Providers**:

- Habilita **Email**.
- La aplicación espera que la cuenta confirme el correo antes de iniciar sesión. Configura el envío de correo/SMTP del proyecto para que los mensajes de confirmación y recuperación lleguen correctamente.
- El botón de Google solo funcionará si habilitas el proveedor Google y completas sus credenciales OAuth. Usa como callback la URL que Supabase muestra en la configuración de ese proveedor y añade el dominio de la aplicación a los orígenes/redirects autorizados en Google.

## 5. Ejecutar la aplicación

Desde una terminal situada dentro de `Fia-o-main/`, ejecuta:

```bash
python -m http.server 8080
```

En Windows también puede ser necesario:

```bash
py -m http.server 8080
```

Abre `http://localhost:8080/index.html` en el navegador. Para iniciar sesión directamente, usa `http://localhost:8080/login.html`.

No abras los HTML mediante `file://`: la autenticación y sus redirecciones necesitan un origen HTTP. En un hosting estático publica el contenido de la carpeta raíz conservando las rutas relativas (`asset/`, `supabase/` y los HTML).

## 6. Storage y configuración adicional

El SQL crea el bucket público `fiao-media` y sus políticas. Las imágenes se leen públicamente, pero los usuarios autenticados solo pueden escribir/actualizar/eliminar archivos dentro de la carpeta cuyo primer segmento sea su propio UUID.

No hay que poner ninguna clave de servidor en el navegador. No se requiere un comando npm ni ejecutar Vite para la versión HTML.

## Alcance conocido de esta entrega

- El módulo de propietarios, sus clientes, productos, fiados, pagos, inventario, reportes y perfil usa Supabase.
- El flujo de cuenta de cliente y vinculación/invitación entre propietario y cliente no está implementado de forma segura en el esquema recibido. Por eso el registro de clientes se informa como no disponible y el dashboard de cliente muestra un estado vacío; no inventa ni expone deudas de otro negocio.
- El formulario de soporte guarda el mensaje en `contact_messages`; no envía correos automáticamente.
- Los recordatorios se registran en la base de datos y abren WhatsApp o el cliente de correo para que el usuario los envíe. El navegador no envía mensajes por sí solo.
- Google OAuth necesita la configuración externa descrita arriba.

Antes de utilizar datos reales, prueba el flujo con un proyecto Supabase nuevo y una cuenta de prueba. La integración no pudo validarse contra un proyecto remoto porque no se proporcionaron URL ni clave del proyecto.

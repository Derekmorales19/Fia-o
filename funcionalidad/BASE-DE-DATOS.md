# Base de datos e inicio de sesión - guía para el equipo

La aplicación **no trae una base de datos conectada**. Cada equipo debe crear la suya y conectarla. Esta guía dice qué hay que hacer, qué está permitido y qué no.

## 1. Qué necesita la aplicación

El código actual está escrito para **Supabase** (PostgreSQL + usuarios + reglas de seguridad). Usa:

| En Supabase | Para qué |
|---|---|
| Auth (correo y contraseña, opcional Google) | Registro, inicio de sesión, recuperar contraseña |
| Tabla `profiles` | Datos del negocio y reglas de crédito de cada comerciante |
| Tabla `clients` | Clientes del negocio |
| Tabla `products` | Inventario |
| Tablas `credit_entries` y `credit_entry_items` | Cada fiado y cada pago, con sus productos |
| Tabla `reminders` | Historial de recordatorios enviados |
| Tabla `contact_messages` | Mensajes de la pantalla Contacto |
| Función `register_fiado_sale` | Venta fiada desde inventario en un solo paso (descuenta stock y crea el fiado) |
| Triggers de reglas de crédito | Impiden pagar más de lo que se debe, pasar el límite, archivar clientes con deuda, etc. |

Todo eso se crea con un solo archivo: [`supabase/schema.sql`](supabase/schema.sql).

## 2. Conectar Supabase (camino recomendado)

1. Crear un proyecto gratis en https://supabase.com.
2. **SQL Editor > New query**: pegar todo `supabase/schema.sql` y ejecutar (Run). Es para un proyecto **nuevo**; las carpetas `supabase/migrations/` solo sirven para actualizar una base vieja, no hace falta correrlas.
3. **Project Settings > API**: copiar la *Project URL* y la clave *anon / publishable*.
4. En `funcionalidad/`, copiar `.env.example` como `.env.local` y pegar:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=la-clave-anon
   ```
5. **Authentication > URL Configuration**: en *Site URL* y *Redirect URLs* poner la dirección donde corre la app (`http://localhost:5173` en desarrollo, y la dirección publicada después). Sin esto fallan "olvidé mi contraseña" y Google.
6. `npm run dev`, crear una cuenta en `/register`, completar `/setup` y probar: crear un cliente, un producto, un fiado y un pago.

Opcional - Google: **Authentication > Providers > Google**, con las credenciales de Google Cloud y la URL de retorno `https://xxxx.supabase.co/auth/v1/callback`. No hay que cambiar código.

## 3. Qué SÍ se puede hacer

- Crear su propio proyecto de Supabase y conectarlo como dice arriba.
- Agregar columnas o tablas nuevas, siempre que:
  - tengan `owner_id` (o `user_id`) que apunte al usuario, y
  - tengan **RLS activado** con una política `owner_id = auth.uid()` (copiar el modelo de la sección 8 de `schema.sql`).
- Cambiar qué datos pide el registro o el setup (`src/pages/Register.jsx`, `src/pages/Setup.jsx`) y guardarlos en `profiles`.
- Agregar roles (por ejemplo dueño / empleado). Eso requiere una columna de rol y **políticas RLS nuevas**; esconder botones en pantalla no es seguridad.
- Cambiar las reglas de crédito, pero en los triggers de la base (sección 11), no solo en pantalla.

## 4. Qué NO se puede hacer

- **No** poner la clave `service_role` / *secret* en el frontend ni en ninguna variable `VITE_`. Todo lo `VITE_` queda visible en el navegador. Solo va la clave *anon / publishable*.
- **No** subir `.env.local` a GitHub (ya está en `.gitignore`).
- **No** desactivar RLS "para que funcione". Si algo da error de permisos, falta una política, no hay que quitar la seguridad.
- **No** escribir consultas a la base dentro de las páginas. Todo va en `src/api/` (un archivo por área).
- **No** cambiar los parámetros de `register_fiado_sale` sin cambiar también `src/api/productsApi.js` y `src/offline/index.js`.
- **No** ejecutar `schema.sql` sobre una base que ya tiene datos reales sin respaldo.

## 5. Si prefieren Firebase en lugar de Supabase

Se puede, pero **no es solo cambiar las claves**: hay que reescribir la capa de datos. Lo que cambia y lo que no:

| Se reescribe | Se mantiene igual |
|---|---|
| `src/api/supabaseClient.js` -> cliente de Firebase | Todas las pantallas (`src/pages/`) |
| `src/api/authClient.js` y `src/contexts/AuthContext.jsx` -> Firebase Auth | Las reglas de negocio puras (`src/lib/credit.js`, `products.js`, `reports.js`...) y sus pruebas |
| `src/api/*Api.js` -> consultas a Firestore | El diseño, el tutorial y las traducciones |
| Reglas RLS -> **Firestore Security Rules** (cada documento con `ownerId == request.auth.uid`) | |
| `register_fiado_sale` y los triggers de crédito -> transacciones de Firestore o Cloud Functions | |
| `src/lib/env.js` y `.env.example` -> variables de Firebase | |

Regla clave: las funciones de `src/api/` deben devolver **los mismos datos con los mismos nombres** que hoy, así las pantallas no se tocan. Las validaciones de dinero (límite de crédito, no pagar de más, stock) tienen que quedar del lado del servidor (reglas o Cloud Functions), no solo en la pantalla.

## 6. Lo que no aplica todavía

La sección 14 (sincronización sin conexión) y la 15 (`app_releases`) de `schema.sql` son para la app Android. Se crean igual al correr el archivo, pero la web no las usa. No hace falta tocarlas.

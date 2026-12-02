# Informe de reparación — FIA'O HTML + Supabase

## Resumen

Se conservó la aplicación HTML existente como interfaz principal. No se convirtió a React ni se sustituyeron las páginas por una segunda aplicación. La carpeta `funcionalidad/` se mantuvo intacta y se utilizó como referencia para el esquema y las reglas existentes.

Se incorporó una capa compartida de acceso a Supabase para las páginas HTML y se conectaron los módulos de negocio del propietario con tablas/RPC del SQL incluido. Las operaciones financieras críticas se trasladaron a funciones PostgreSQL transaccionales para que el navegador no decida por sí solo el saldo, el FIFO ni el descuento de inventario.

## Cambios por archivo

- `asset/js/supabase-config.js` — punto único para URL y clave pública; sin credenciales incluidas.
- `asset/js/fiao-app.js` — cliente Supabase único, Auth/session, protección de páginas privadas, preferencias locales, lecturas paginadas, cálculos en centavos, carga de perfil/imagen y agregación del libro de fiados mediante pagos asignados.
- `asset/js/login.js` — inicio y cierre de sesión con Supabase Auth, recuperación/cambio de contraseña, control de confirmación y redirecciones permitidas; OAuth de Google sujeto a configuración externa.
- `asset/js/register.js` — registro real de propietarios, validación de campos y alta del perfil; informa que el alta de cliente no está habilitada.
- `asset/js/dashboard.js` — elimina el comportamiento de demostración y deja compatibilidad con la ruta HTML del dashboard.
- `asset/js/owner-dashboard.js` — tarjetas y actividad basadas en los registros reales.
- `asset/js/owner-clients.js` — CRUD, búsqueda/filtros, historial, archivo conservando trazabilidad y registro de recordatorios.
- `asset/js/owner-credits.js` — fiados y pagos reales, historial, estados, filtros, pagos FIFO y prevención de pagos mayores al saldo.
- `asset/js/owner-products.js` — catálogo/stock, búsqueda, edición/archivo, imágenes, movimientos y venta fiada mixta con descuento de inventario transaccional.
- `asset/js/owner-reports.js` — reportes y exportaciones derivados de las filas reales de créditos/pagos.
- `asset/js/customer-dashboard.js` — elimina movimientos y saldos ficticios; informa que el portal no tiene vínculo cliente-negocio implementado.
- `asset/js/profile.js` — carga/actualiza el perfil autenticado, correo, teléfono, negocio, código y avatar.
- `asset/js/contacto.js` — FAQ, filtros y formulario que almacena consultas; deja claro que no existe envío automático de correo ni servicio de IA conectado.
- `asset/js/index.js`, `asset/js/about.js` — normalización del nombre de la preferencia de idioma y sincronización de preferencias.
- `login.html`, `register.html`, `owner-dashboard.html`, `owner-clients.html`, `owner-products.html`, `owner-credits.html`, `owner-reports.html`, `customer-dashboard.html`, `profile.html`, `contacto.html` — orden correcto de scripts Supabase/configuración/capa común/script de página, ajustes de datos iniciales de ejemplo y rutas hacia páginas que sí existen.
- `index.html`, `footer.html` — enlaces del pie dirigidos a rutas HTML disponibles; enlaces legales no publicados y redes sin destino dejaron de simular navegación.
- `README.md` — apunta a las instrucciones de esta versión HTML y al SQL consolidado.
- `supabase/SETUP_COMPLETO.sql` — setup único que reúne el esquema existente y sus migraciones, añade las columnas que usan los formularios HTML, las vistas de saldos, asignación FIFO de pagos, RPC idempotentes, descuento de stock bajo bloqueo, auditoría de stock, RLS y políticas de Storage.
- `INSTRUCCIONES-HTML-SUPABASE.md` — configuración y puesta en marcha.

## Reglas de datos aplicadas

- Supabase Auth es la identidad; cada fila comercial se asocia al `auth.uid()` del propietario.
- Las tablas públicas de datos de negocio llevan RLS y políticas vinculadas al propietario. Las políticas de actualización incluyen comprobaciones de pertenencia para evitar reasignar registros a otro usuario.
- Los saldos se derivan de los fiados y las asignaciones de pagos; no se guardan como un total editable.
- `register_payment_fifo` crea el pago y asigna su importe a los fiados más antiguos en la misma transacción. Un error revierte toda la operación.
- `register_fiado_sale_mixed` valida el cliente, producto, cantidad y existencias, registra el fiado, guarda sus líneas y descuenta el inventario dentro de una transacción. La RPC exige clave idempotente.
- Los montos se almacenan como `numeric(...,2)` y el JavaScript suma cantidades convertidas a centavos enteros.
- Los productos y clientes se archivan en lugar de borrar su historia comercial. El SQL impide archivar un cliente con saldo pendiente.

## Pruebas y verificaciones ejecutadas

- **73/73 pruebas** originales de la implementación `funcionalidad/` pasaron con `node --test tests/*.test.mjs`. Son pruebas de reglas/servicios React existentes; no equivalen a pruebas de la interfaz HTML ni a una prueba de conexión remota.
- `node --check` pasó para todos los archivos `asset/js/*.js`, incluida la lógica de reintentos con claves idempotentes estables.
- Se analizaron 13 archivos HTML: 151 referencias locales a recursos/enlaces y no quedó ninguna ruta local inexistente ni ningún ID HTML duplicado.
- Se levantó el sitio con el servidor HTTP estático y las 12 páginas principales respondieron HTTP 200.
- Los tres RPC invocados por los JavaScript (`register_fiado`, `register_payment_fifo`, `register_fiado_sale_mixed`) tienen declaraciones en el SQL consolidado.
- Se comprobó por inspección estática que el almacenamiento local del sitio HTML se limita a idioma/tema y uso temporal de interfaz; clientes, productos, fiados y pagos no se guardan como datos de negocio en `localStorage`.
- Se revisó en el SQL la habilitación de RLS para perfiles, clientes, productos, operaciones, líneas, recordatorios, mensajes de contacto, auditoría, movimientos de stock y asignaciones FIFO.

## Limitaciones que requieren Supabase/configuración real

- No se suministraron credenciales ni un proyecto Supabase, y en el entorno no hay cliente `psql`; por tanto **no se pudo ejecutar el SQL en PostgreSQL ni probar Auth, RLS, RPC, Storage o la UI contra un backend real**. No se afirma que esas pruebas remotas hayan pasado. Tampoco se da por realizada una prueba visual end-to-end del navegador.
- Se debe colocar URL y Publishable Key, ejecutar el SQL y configurar los redirect URLs/SMTP de Auth según `INSTRUCCIONES-HTML-SUPABASE.md`.
- El portal cliente/invitaciones/vinculación segura propietario-cliente no existe en el esquema fuente revisado; se dejó como estado no disponible en lugar de simular acceso a deudas.
- El botón de Google depende de configurar Google OAuth en Supabase.
- El formulario de contacto almacena mensajes pero no despacha correos. Los recordatorios solo se envían después de que el usuario confirme en WhatsApp/correo abierto por el navegador.
- No existe publicación de Política de Privacidad ni Términos legales en los archivos originales; se dejaron indicados como no publicados en lugar de enlazar páginas inexistentes.

## Resultado

La entrega queda preparada para conectar el sitio HTML con un proyecto Supabase nuevo y contiene el SQL consolidado solicitado. La verificación definitiva de la base de datos y de los flujos con usuarios reales requiere ejecutar el setup y probar con las credenciales del proyecto nuevo.

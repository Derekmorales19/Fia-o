# FIA'O - Parte funcional (la aplicación)

Esta carpeta contiene **la aplicación** de FIA'O: iniciar sesión, panel, créditos/fiados, pagos, productos e inventario, clientes, informes, contacto, perfil y el recorrido guiado (tutorial).

La **parte informativa** (la web de presentación) está en la raíz del repositorio (`index.html`, `about.html`, `contacto.html`, `asset/`) y no depende de esta carpeta.

```
Fia-o/
  index.html, about.html, contacto.html, asset/ ...   web informativa (HTML + CSS)
  funcionalidad/                                      la aplicación (este README)
```

## Tecnología

- React + Vite (JavaScript/JSX), Tailwind, TanStack Query, React Router.
- Base de datos y usuarios: **Supabase** (hay que conectar uno propio, ver [BASE-DE-DATOS.md](BASE-DE-DATOS.md)).
- Node.js 22 o superior.

## Cómo ejecutarla

```bash
cd funcionalidad
npm ci
cp .env.example .env.local      # y completa los datos de Supabase
npm run dev                     # abre http://localhost:5173
```

Sin `.env.local` la app abre, pero no se puede iniciar sesión ni guardar nada.

Comandos útiles:

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local de desarrollo |
| `npm test` | Pruebas de la lógica de negocio (créditos, productos, informes, etc.) |
| `npm run lint` | Revisión de estilo y errores |
| `npm run build` | Compila la app a `dist/` para publicarla |

## Pantallas y rutas

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Acceso y cuenta | Público |
| `/setup` | Datos iniciales del negocio (primer ingreso) | Con sesión |
| `/dashboard` | Panel: resumen del día, a quién cobrar, actividad | Con sesión y perfil completo |
| `/credit` | Fiados y pagos, límites, vencidos | Igual |
| `/products` | Inventario, venta fiada, movimientos de stock | Igual |
| `/clients` | Clientes, saldos, recordatorios por WhatsApp/correo | Igual |
| `/reports` | Informes con filtros, exportar PDF y Excel | Igual |
| `/contact` | Ayuda y preguntas frecuentes | Igual |
| `/profile` | Datos de la cuenta, preferencias, repetir recorrido | Igual |

`/` lleva a `/dashboard` si hay sesión y a `/login` si no. El botón **Volver al inicio** y los enlaces del pie de página llevan a la web informativa (variable `VITE_INFO_URL`, ver `.env.example`).

## Estructura

```
src/
  api/         acceso a Supabase (un archivo por área)
  contexts/    sesión, idioma y tema
  lib/         reglas de negocio y utilidades (funciones puras, con pruebas)
  tour/        recorrido guiado (pasos, overlay, traducciones)
  components/  piezas compartidas (components/ui = kit de shadcn)
  pages/       una pantalla por archivo
  offline/     cola sin conexión (solo se activa en Android, en la web va directo a Supabase)
  native/      código de Android (inactivo en la web, ver abajo)
supabase/      esquema de la base de datos y migraciones
tests/         pruebas (npm test)
```

## Qué se dejó fuera respecto al proyecto original (Fia-O Christian.zip)

- **Páginas informativas**: Home (landing), Privacidad y Términos. La parte informativa es la web de la raíz.
- **Android**: la carpeta `android/`, `capacitor.config.ts`, los scripts `build:android`/`android`, y `api/` (servicio de actualizaciones del APK) con su prueba.
- **Despliegue automático** (`.github/workflows/deploy.yml`) y documentación del repositorio anterior.

`src/native/` y `src/offline/` se conservaron porque el resto del código los importa. En el navegador `IS_NATIVE` vale `false`, así que no hacen nada. Cuando se trabaje Android se retoma desde ahí.

## Reglas para quien trabaje aquí

- Toda consulta a la base pasa por `src/api/`. No escribas consultas sueltas en las páginas.
- Los textos visibles van en español e inglés (`src/lib/translations.js`).
- Si agregas un paso al recorrido, actualiza `src/tour/tourSteps.js` y su `data-tour` en la pantalla.
- `AGENTS.md` tiene más reglas de arquitectura (escrito para el proyecto original; ignora lo de Android).

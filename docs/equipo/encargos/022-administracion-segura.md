# 022 · Espacio de administración protegido (fila 23)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/022-administracion-segura`
- **Estado:** pendiente

## Qué hay que conseguir
Crear un espacio de administración para gestionar comentarios y peticiones de nuevos puntos y animales, accesible exclusivamente a una cuenta administradora aprobada por la dueña y protegida con una autenticación más fuerte que el inicio de sesión con Google por sí solo.

## Lo que pide la dueña, con sus palabras
- **23 · General:** No existe un usuario administrador con pantalla de administrador donde poder gestionar el feedback, las peticiones de nuevos puntos de buceo, de nuevos animales... → Tienes que crear un usuario especial en supabase con permisos de administrador. Ese tipo de usuario deberá hacer login de una forma mas segura que simplemente loguearse con google, ya que soy yo el que tiene que aprobar ese rol de admin. Debe estar protegido para que ningun usuario que no sea admin pueda acceder al espacio de admin. Es alto impacto y la calidad de esto debe ser suprema (usa Sol)

## Contexto
Revisar el inicio y cierre de sesión en src/account.ts, la conexión y las RPC en src/lib/cloud.ts, los comentarios en src/components/Feedback.tsx y src/lib/feedback.ts, el flujo existente en docs/equipo/COMENTARIOS.md y scripts/equipo/feedback.mjs, las peticiones de puntos en src/lib/wanted.ts y sus RPC, y las migraciones de supabase/migrations/. Localizar también el origen real de las peticiones de animales antes de diseñar su gestión. La decisión del 18 de diciembre limita los comentarios a usuarios con sesión y conserva hasta tres capturas. No introducir credenciales ni datos personales en el repositorio.

## Criterios de aceptación
- [ ] Existe un procedimiento documentado para que la dueña apruebe y revoque el rol de una cuenta concreta mediante una operación privilegiada; ninguna cuenta puede concederse el rol desde el cliente ni mediante una RPC accesible a usuarios normales.
- [ ] El acceso administrativo exige, además de iniciar sesión, un segundo factor verificado; documentar su alta, recuperación y revocación sin guardar secretos en el repositorio.
- [ ] Con una cuenta administradora aprobada y el segundo factor verificado se abre la pantalla de administración; sin sesión, con una cuenta normal, con un rol revocado o sin el segundo factor, no se accede ni se obtienen datos administrativos mediante llamadas directas a la base de datos o RPC.
- [ ] La pantalla permite consultar comentarios y sus capturas y gestionar su estado de revisión, conservando el flujo y los datos existentes.
- [ ] La pantalla permite consultar y tramitar las peticiones existentes de nuevos puntos y animales, mostrando su estado y el resultado de cada acción. Si alguna clase de petición no dispone de almacenamiento o trámite existente, implementarlo de forma persistente y documentar el flujo.
- [ ] Las operaciones administrativas se autorizan en el servidor para cada lectura y cambio, con mínimo privilegio y sin exponer claves privilegiadas al navegador; hay pruebas de acceso permitido y denegado.
- [ ] Los estados de carga, error y ausencia de peticiones son comprensibles en catalán, castellano e inglés, tanto en móvil como en escritorio.
- [ ] Documentar las migraciones, configuración y pasos de puesta en marcha y reversión; no aplicar cambios a producción ni crear una cuenta real durante el encargo.

## Modelo y esfuerzo
gpt-6.2-sol, alto: Lo pide la dueña y comprende autenticación reforzada, permisos y base de datos.

## Pruebas
Ejecutar `npx tsc -b`, `npx vitest run` y `npm run build`. Crear pruebas automatizadas de permisos, segundo factor, revocación y gestión de los tres tipos de petición, incluidas llamadas directas no autorizadas. Preparar la nube de juguete con `VITE_SUPABASE_URL=http://localhost:54429 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/codex-nube-dist --emptyOutDir`, `node tests/backend/server.ts 54429 data/cache/codex-cuentas-test` y `npx vite preview --outDir data/cache/codex-nube-dist --port 4283 --bypass-lock`; ejecutar `URL=http://localhost:4283/diveglobe/ node tests/browser/asks.mjs` y una prueba de navegador nueva para administración, también con `MOBILE=1`. Verificar las políticas y el segundo factor contra una instancia local de Supabase real: el servidor de juguete por sí solo no demuestra la seguridad. Los comandos con asignaciones prefijadas son los de AGENTS.md; en PowerShell establecer las variables de entorno equivalentes antes de ejecutarlos.

## Casos límite a cubrir
Cubrir sesión ausente, usuario normal, administrador sin segundo factor, con segundo factor y revocado; listas vacías y con varios elementos; errores de red; móvil, escritorio y tres idiomas. Registrar en el informe cualquier limitación que impida verificar la seguridad con Supabase real.

## Fuera de alcance
Publicar, modificar producción, introducir secretos o datos personales y conceder el rol a una cuenta real.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**

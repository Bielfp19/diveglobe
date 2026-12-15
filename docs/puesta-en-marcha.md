# Poner en marcha las cuentas

Unos diez minutos, una sola vez. Mientras no se haga, la web publicada funciona como siempre y no enseña nada de cuentas.

## 1. Base de datos (Supabase)

1. En [supabase.com](https://supabase.com), crear una organización y un proyecto. Plan **Free**, región de la Unión Europea.
2. En **SQL Editor**, ejecutar los archivos de `supabase/migrations/`, por orden de nombre. Si el proyecto ya estaba en marcha, solo los nuevos (por ejemplo `20261216120000_espacio.sql`, que pone el tope de espacio por cuenta y el almacén `clips` de los vídeos pequeños, y `20261217120000_amigos.sql`, que añade el buscador y las solicitudes de amistad).
3. En **Authentication → URL Configuration**:
   - Site URL: `https://bielfp19.github.io/diveglobe/`
   - Redirect URLs: esa misma y `http://localhost:5173/diveglobe/`
4. Apuntar la **Project URL** y la clave **publishable** (o `anon`). La clave `service_role` no se usa ni se copia a ningún sitio.

## 2. Entrar con Google

1. En [console.cloud.google.com](https://console.cloud.google.com), crear un proyecto y abrir **Google Auth Platform**.
2. Tipo de usuarios: **External**. Página principal: la web. Política de privacidad: `https://bielfp19.github.io/diveglobe/privacitat.html`.
3. Permisos: solo `openid`, `email` y `profile`.
4. Crear un cliente de tipo **Web application**, con `https://<proyecto>.supabase.co/auth/v1/callback` como Authorized redirect URI.
5. Copiar el Client ID y el Client Secret en Supabase, en **Authentication → Providers → Google**. El secreto va solo ahí.
6. Pasar la aplicación a **In production**. En pruebas solo entran las personas apuntadas en una lista. Con estos permisos no hace falta la revisión larga; para que la pantalla de Google enseñe nombre y logo hay que pedir la de marca, que tarda unos días.

## 3. La web

En GitHub, **Settings → Secrets and variables → Actions → Variables**:

| Variable | Valor |
|---|---|
| `SUPABASE_URL` | la Project URL |
| `SUPABASE_KEY` | la clave publishable |

No son secretas: van dentro de la web y lo que protege los datos son los permisos de cada fila. Después, lanzar **Publicar** a mano o hacer push a `main`.

## 4. Fotos desde enlaces de Google Fotos y GoPro

La web no puede leer esas páginas directamente (no lo permiten desde otro sitio), así que pasa por una función de Supabase, `nube`, que solo habla con Google Fotos y GoPro y solo atiende a quien ha entrado con su cuenta. Con la [CLI de Supabase](https://supabase.com/docs/guides/cli), una sola vez:

```sh
supabase login
supabase link --project-ref <proyecto>
supabase functions deploy nube --no-verify-jwt
```

`--no-verify-jwt` es a propósito: un `<video>` no puede mandar cabeceras, así que la función comprueba ella misma la sesión, que le llega en la cabecera o en `?t=`. Sin la función, el botón «Enlace» falla con un aviso y lo demás sigue igual.

Ninguna de las dos vías es oficial: si Google o GoPro cambian sus páginas, puede dejar de funcionar hasta que se adapte `supabase/functions/nube/core.ts`. Los vídeos de Google que se ven en la web pasan por esa función y cuentan como tráfico del plan gratuito (5 GB al mes).

## 5. El reconocimiento de animales

El modelo va en una release, no en git. Con `public/ia` ya generado (ver el README), una sola vez:

```sh
gh release create ia-1 public/ia/* --title "Modelo de reconocimiento" --notes "BioCLIP 2 a 4 bits. Licencia MIT."
```

Sin esa release la web se publica sin la función. Cada persona que la estrena se baja unos 240 MB, y GitHub Pages recomienda no pasar de 100 GB al mes: da para unas 400 personas nuevas cada mes.

## 6. Comprobar

1. Entrar con Google y ver el nombre en el diario.
2. Añadir una inmersión con foto y entrar en otro aparato: tiene que aparecer.
3. Crear un regalo, abrirlo con otra cuenta y seguir la guía.
4. Pegar un enlace compartido de Google Fotos o de GoPro en una inmersión.
5. Retar a un amigo a un combate y jugarlo desde la otra cuenta.
6. Al rato de pegar el enlace, en la cuenta, «Espacio en la nube» tiene que marcar algo más que 0 MB: son las copias pequeñas de ese enlace.
7. Borrar la cuenta de prueba.

## Mantenimiento

- Supabase pausa los proyectos gratuitos tras una semana sin uso. `.github/workflows/despierta.yml` hace una consulta cada dos días. GitHub apaga las tareas programadas de los repositorios públicos tras 60 días sin cambios y avisa por correo: basta con volver a activarla.
- El plan gratuito da 0,5 GB de base y 1 GB de archivos para todo el proyecto. Solo se guardan copias ligeras (fotos ≤ 800 kB, vídeos de los enlaces a 360p) y cada cuenta tiene un tope de 150 MB, así que caben unas seis personas que lo llenen del todo. Para cambiar el tope basta con reescribir la función `space_quota()` en el SQL Editor.

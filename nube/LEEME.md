# Cuentas de EndoInforme («entrar con mi usuario en cualquier box»)

Servicio mínimo (Cloudflare Worker + base D1) que guarda **un bloque cifrado por médico**. Está apagado mientras la app se construya sin `NUBE_URL`.

## Qué viaja y qué no
- **Viaja, cifrado en el navegador:** nombre, especialidad, registro, firma, clave numérica (hash), plantillas, combos, preferencias, diccionario del dictado y, si el box no tiene los suyos, institución y logo.
- **No viaja:** datos del paciente, informe en curso, historial de exámenes, biopsias pendientes, fotos, «Mis números» ni bitácora.
- El servidor ve: un hash del nombre de usuario, fechas, tamaño del bloque y la dirección IP de la conexión (guarda solo un hash, para limitar intentos).

## Cómo se protege
- Contraseña de 10 caracteres o más → PBKDF2-SHA-256 (600 000 vueltas) → HKDF: una llave para ingresar y otra para descifrar. Solo la primera sale del equipo.
- El perfil se cifra con AES-GCM 256 y una llave al azar, envuelta con la contraseña y con el código de recuperación. **Sin contraseña ni código, nadie puede recuperar el perfil.**
- Tope de intentos por usuario y por conexión. Sesión de 12 horas en un box; 90 días en un computador propio.

## Encenderlo
La base `endoinforme-cuentas` ya está creada (vacía, plan gratis).
1. En Cloudflare, crear un token de API con la plantilla **Edit Cloudflare Workers** más el permiso **Account · D1 · Edit**, y guardarlo en este repositorio como secreto `CLOUDFLARE_API_TOKEN` (Settings → Secrets and variables → Actions).
2. Ejecutar el workflow **Servicio de cuentas** (`cuentas.yml`): crea las tablas, publica el servicio y lo deja en `https://cuentas.saluvel.cl` (ver `wrangler.jsonc`).
3. Escribir esa dirección en `fuente/nube-url.txt`, agregarla a `connect-src` en `desktop/src-tauri/tauri.conf.json` y construir la app (web y escritorio). Borrar el archivo y reconstruir la apaga.

Probar en un computador: `npx wrangler d1 execute endoinforme-cuentas --local --file esquema.sql && npx wrangler dev --local`. Los casos 360-365 (`fuente/tools/casos-extra/nube.js`) corren la app contra este mismo código.

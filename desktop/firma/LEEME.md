# Firma de las actualizaciones de EndoInforme

La app de escritorio (v1.2.48 en adelante) solo se actualiza sola si el instalador viene con una firma
(`.sig`) hecha con la clave privada de SALUVEL. La clave **pública** va dentro de la app
(`desktop/src-tauri/clave-publica.txt`); la **privada** vive solo en tu PC (bien guardada) y como secreto
de GitHub. Si alguien sube un instalador falso a GitHub, las apps instaladas lo rechazan.

## Mientras no exista la clave (modo transición)

Si `clave-publica.txt` todavía dice `PEGAR_AQUI_LA_CLAVE_PUBLICA` **y** no existe el secreto `ENDO_SIGN_KEY`,
el workflow publica los instaladores sin `.sig` (con un aviso) y la app compilada así se actualiza sola
verificando solo el SHA-256 que publica GitHub, como hasta la v1.2.46. Así la v1.2.47 salió sin firma y aun así
podrá pasar sola a la primera versión firmada. En cuanto se pega la clave pública o se crea el secreto, se exige
la firma (y si no calzan, el workflow se detiene).

## Crear la clave (una sola vez)

1. En tu PC, abre una terminal en la carpeta del repositorio y ejecuta:
   `node desktop/firma/generar-clave.js`
2. Eso escribe la clave pública en `desktop/src-tauri/clave-publica.txt` y guarda la privada en tu carpeta
   personal, en `EndoInforme-clave-privada-NO-COMPARTIR.txt`.
3. En GitHub: repositorio **Saluvel/EndoInforme → Settings → Secrets and variables → Actions → New repository
   secret**. Nombre: `ENDO_SIGN_KEY`. Valor: la línea de 64 letras y números del archivo del paso 2 (solo esa
   línea, sin las que empiezan con #). Guardar.
4. Haz commit y push de `desktop/src-tauri/clave-publica.txt` (solo ese archivo; la privada NUNCA va al repositorio).
5. Guarda una copia del archivo de la clave privada en un lugar seguro (pendrive guardado o gestor de
   contraseñas) y bórralo del escritorio del PC. Si la pierdes, las apps ya instaladas no podrán actualizarse
   solas a versiones firmadas con una clave nueva (habría que instalar una vez a mano).

Comprobar en tu PC que la privada calza con la pública (opcional):
`ENDO_SIGN_KEY=<la línea de 64> node desktop/firma/firmar.js comprobar` (en PowerShell:
`$env:ENDO_SIGN_KEY="<la línea>"; node desktop/firma/firmar.js comprobar`).

## Qué hace el workflow

`.github/workflows/instaladores.yml`, al crear un tag `vX.Y.Z`:
1. Comprueba que `ENDO_SIGN_KEY` calce con `clave-publica.txt` (si no, se detiene antes de compilar).
2. Compila y publica el `.exe` y el `.dmg` (tauri-action).
3. Firma cada instalador y sube `<instalador>.sig` al mismo release.

## Mensaje firmado

`"EndoInforme-actualizacion-v1\n" + nombre del archivo + "\n" + sha256 del archivo (hex) + "\n"`,
firma ed25519 en hexadecimal. Como el nombre lleva la versión, un instalador viejo no puede hacerse pasar por
uno nuevo; además la app rechaza instalar una versión igual o anterior a la suya.

## Transición

- Apps **v1.2.47 o anteriores**: no saben de firmas. Siguen actualizándose como antes (comparan el SHA-256 que
  informa GitHub) y así reciben la v1.2.48, que ya verifica firmas.
- Apps **v1.2.48 en adelante**: solo instalan solas releases con `.sig` válido. Si el `.sig` falta o no calza,
  muestran el error y ofrecen abrir la página oficial de descargas (no abren solas la descarga).
- Por eso la v1.2.48 debe publicarse **después** de los pasos 1-4: el workflow se niega a compilar si la clave
  pública sigue siendo el marcador `PEGAR_AQUI_LA_CLAVE_PUBLICA` o si el secreto no calza.

## Probar una firma a mano

`node desktop/firma/firmar.js verificar EndoInforme_1.2.48_x64-setup.exe` (con el `.sig` al lado), o con
Rust: `cargo run --example verificar -- <archivo>` en `desktop/src-tauri`.

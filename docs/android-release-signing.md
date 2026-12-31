# Handy Docs Android release signing / Firma permanente de Android

[English](#english) | [Español](#español)

## English

**Release rule:** Android installs an update over an existing app when the application ID and signing certificate match, and the version code does not decrease. Keep `dev.fabesa.handydocs` and one owner-controlled signing key for the entire release series. A new successful run of the dedicated **Android release APK** workflow assigns versionCode `1000 + run_number`, versionName `1.0.<run_number>`. A rerun retains the original version and commit; start a fresh run for a new update. Do not distribute obsolete artifacts or reset/recreate the release workflow's numbering. Do not manually distribute release builds with a competing version sequence.

### One-time setup (repository owner, Windows PowerShell)

1. Install JDK 21 and GitHub CLI, and authenticate CLI with `gh auth login`.
2. Generate the signing key **outside the repository**, only once. If it exists, do not overwrite or regenerate it. Use a unique strong printable-ASCII password when prompted (PKCS12 uses the same password for the private key and keystore). Save it in a password manager.

   ```powershell
   $dir = Join-Path $env:USERPROFILE "fabesa-signing"
   New-Item -ItemType Directory -Force -Path $dir | Out-Null
   $key = Join-Path $dir "handy-docs-release.p12"
   if (Test-Path $key) { throw "Existing release key — do not replace it" }
   keytool -genkeypair -storetype PKCS12 -keystore $key -alias handy-docs -keyalg RSA -keysize 4096 -validity 10000
   ```

   Retain at least two secure, encrypted/backed-up copies of the keystore in addition to the password. Restrict access. Losing or replacing the private key prevents same-signature APK updates. Do not commit it, send it through chat, or store it in an unprotected cloud folder. The base64 representation is also secret.
3. In [GitHub repository environments](https://github.com/fabiobenavides/handy-docs/settings/environments), create an environment named **android-release**. Under deployment branches and tags, select **Selected branches and tags**, add a **Branch** rule exactly `main`, no tag rule. Protect `main` (PR/code review for workflow changes) and restrict collaborators. Optional reviewer approval adds a second manual gate. Environment secrets and deployment branch policies are available for public repositories on GitHub Free; this repository is public.
4. Upload the key as an **environment** secret and enter the password interactively; do not use repository-wide secrets. If the environment has not been configured and restricted, stop before setting secrets.

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes($key)) | gh secret set HANDY_DOCS_KEYSTORE_BASE64 --env android-release --repo fabiobenavides/handy-docs
   gh secret set HANDY_DOCS_KEYSTORE_PASSWORD --env android-release --repo fabiobenavides/handy-docs
   keytool -list -v -storetype PKCS12 -keystore $key -alias handy-docs
   ```

   In the output of the last command, find the certificate fingerprint **SHA256**. It is public information, not the private key. In the same GitHub environment, add an **environment variable** named `HANDY_DOCS_CERT_SHA256` with the exact SHA-256 fingerprint (64 hexadecimal characters; colons accepted). Verify the key is backed up before proceeding. Keep the fingerprint stable; do not change it just to make verification pass. Never expose the keystore or password in logs, issue text, GitHub Variables or artifact files.
5. Merge the release workflow to main via the normal PR process, then open Actions → **Android release APK** → Run workflow → branch **main**. Wait for both build and sign jobs to succeed. Download only the `handy-docs-android-release-v1.0.N` artifact; extract `handy-docs-release-v1.0.N.apk`. Never install the unsigned intermediate or development/debug APK if you intend to update later. A missing secret, wrong password or mismatched certificate fails the release; it cannot silently fall back to debug.

The workflow builds an unsigned, offline APK with no signing credentials, then signs in an isolated fresh runner that does not execute project build scripts. Only the signing step receives the protected environment secrets; it validates the package, version, alignment and certificate and cleans up the temporary keystore. It does not publish to Google Play or create a public release. Retained GitHub artifacts expire; keep copies of successfully distributed signed APKs.

### Debug and release are separate

The test APK uses application ID `dev.fabesa.handydocs.debug`. Install the owner-signed release as a separate app; it can coexist with debug. Never put real documents in debug. Later updates install over the existing signed release without uninstalling.

### Acceptance test on Android

- Install first signed release.
- Open the app in airplane mode; verify the starter screen and language switch.
- Trigger a **new** release workflow run from main. Check its versionCode is greater and certificate SHA-256 identical.
- Open the second APK and select Update, or use `adb install -r <second.apk>`.
- Reopen and verify offline functionality; when storage is implemented, verify a synthetic document and settings remain intact. Do not uninstall for the test.
- If Android rejects an update, check package, certificate and versionCode; never uninstall before a verified backup.

Useful references: [Build and sign Android APKs](https://developer.android.com/build/building-cmdline), [apksigner](https://developer.android.com/tools/apksigner), [GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## Español

**Regla:** Android actualiza una app existente cuando coinciden el identificador y el certificado de firma, y el código de versión no disminuye. Debemos conservar `dev.fabesa.handydocs` y una sola clave permanente de firma bajo custodia del propietario. Cada ejecución nueva del workflow **Android release APK** asigna versionCode `1000 + run_number`, versionName `1.0.<run_number>`. Reejecutar una ejecución anterior conserva la versión y el commit originales. Para una actualización nueva, iniciá una ejecución nueva. No distribuyás artefactos viejos, no reiniciés la numeración del workflow ni generés releases locales con una secuencia competidora.

### Configuración única (propietario del repositorio, Windows PowerShell)

1. Instalá JDK 21 y GitHub CLI; autentícate con `gh auth login`.
2. Generá la clave **fuera del repositorio**, una sola vez. Si existe, no la sobrescribás ni regenerés. Cuando se solicite, usá una contraseña única, larga y formada por caracteres ASCII imprimibles (PKCS12 usa la misma contraseña para el almacén y la clave privada). Guardala en tu gestor de contraseñas.

   ```powershell
   $dir = Join-Path $env:USERPROFILE "fabesa-signing"
   New-Item -ItemType Directory -Force -Path $dir | Out-Null
   $key = Join-Path $dir "handy-docs-release.p12"
   if (Test-Path $key) { throw "Ya existe la clave — no reemplazar" }
   keytool -genkeypair -storetype PKCS12 -keystore $key -alias handy-docs -keyalg RSA -keysize 4096 -validity 10000
   ```

   Conservá al menos dos copias seguras (cifradas y respaldadas) de la clave, además de la contraseña. Perder o cambiar esa clave impide actualizar las APK con esa misma firma. No subás el almacén al código ni lo enviés por chat; su representación en base64 también es secreta.
3. En [Settings → Environments](https://github.com/fabiobenavides/handy-docs/settings/environments) creá **android-release**. En Deployment branches and tags elegí **Selected branches and tags** y agregá exactamente una regla tipo **Branch**: `main`, sin regla de tags. Protegé main mediante PR y revisión de cambios del workflow; limitá colaboradores. Opcionalmente, agregá aprobación de un revisor. En repos públicos como este, GitHub Free permite secretos de ambiente y restricciones de ramas.
4. Guardá la clave y contraseña como **secretos del ambiente**, no secretos generales del repositorio. Primero verificá la restricción a main.

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes($key)) | gh secret set HANDY_DOCS_KEYSTORE_BASE64 --env android-release --repo fabiobenavides/handy-docs
   gh secret set HANDY_DOCS_KEYSTORE_PASSWORD --env android-release --repo fabiobenavides/handy-docs
   keytool -list -v -storetype PKCS12 -keystore $key -alias handy-docs
   ```

   Buscá la huella digital **SHA256** del certificado en el último comando. No es la clave privada. En ese ambiente creá la **variable** `HANDY_DOCS_CERT_SHA256` con los 64 caracteres hexadecimales de la huella (acepta dos puntos). Verificá que la clave esté respaldada. No cambiés esa huella para hacer que una validación pase. Nunca publiqués el almacén o la contraseña en logs, variables sin cifrar, issues ni artefactos.
5. Una vez integrado el workflow en main, abrí Actions → **Android release APK** → Run workflow → rama **main**. Esperá que ambos jobs terminen en verde. Descargá **solo** el artefacto `handy-docs-android-release-v1.0.N` y extraé `handy-docs-release-v1.0.N.apk`. No instalés el artefacto intermedio sin firma ni las APK debug si querés actualizaciones futuras. Si faltan secretos, no coinciden o la contraseña es incorrecta, falla sin generar una APK debug de reemplazo.

El proceso compila sin credenciales, verifica el paquete offline y firma en un segundo runner aislado sin ejecutar los scripts de compilación del proyecto. Solo el paso de firma recibe los secretos del ambiente; verifica paquete, versión, alineación y certificado y elimina la clave temporal. No publica en Google Play ni crea un release público automáticamente. Los artefactos de GitHub vencen; conservá las APK firmadas que distribuyás.

### Debug y release son independientes

El APK de desarrollo usa `dev.fabesa.handydocs.debug`. La versión release firmada usa `dev.fabesa.handydocs` y puede coexistir. No usés documentos reales en debug. Actualizá releases firmados sin desinstalar.

### Prueba de aceptación física (pendiente)

- Instalá la primera versión firmada.
- Abrí en modo avión y verificá la pantalla inicial y ambos idiomas.
- Iniciá una **nueva** ejecución del workflow de release desde main. Verificá versionCode más alto y el mismo SHA-256 del certificado.
- Abrí la segunda APK, elegí Actualizar, o usá `adb install -r <segunda.apk>`.
- Reabrí y verificá la función offline; cuando exista almacenamiento, usá documentos sintéticos para comprobar la conservación.
- Si hay un conflicto, comprobá identificador, certificado y versionCode; nunca desinstalés sin respaldo verificado.

Referencias: [Compilar y firmar APK Android](https://developer.android.com/build/building-cmdline), [apksigner](https://developer.android.com/tools/apksigner), [Ambientes en GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

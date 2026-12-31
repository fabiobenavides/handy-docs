# DevSecOps foundation / Base DevSecOps

## English

1. Create feature branches from develop; merge reviewed PRs after all checks succeed. Promote develop to main via PR.
2. In Settings → Rules → Rulesets (or branch protection), require PRs and the successful CI checks plus Security checks on develop and main after their first successful run. Block force pushes and branch deletion. For solo development, do not require a second reviewer if unavailable; use human review when another collaborator is available. Require no bypass for normal changes.
3. Settings → Security: enable Dependency graph and Dependabot alerts/security updates. The npm audit gate checks the lockfile independently of graph availability; GitHub dependency-review can be added as a separate required check after graph is enabled and proven operational. CodeQL and secret scans run weekly and per PR/push.
4. Android preparation pins Gradle wrapper JAR and distribution SHA-256 against official Gradle release checksums. Update reviewed checksums alongside a Capacitor/Gradle upgrade. ESLint 9 is pinned for current Next eslint-plugin peer compatibility; review migration to ESLint 10 once those peers support it.
5. Configure the owner-controlled main-only android-release environment and secrets following [signing](android-release-signing.md#english). Never run release signing from PR code. Build separately from signing and never commit private keys or documents.
6. Physical acceptance: install signed APK, start offline, test ES/EN, confirm update from first to second signed release without uninstalling. CI verifies compilation, asset bundling, package/version/cert, not physical WebView behavior.
7. For future document features, define storage/threat model, file validation, least permissions, privacy/backup policy and test corrupt/oversized input before enabling real data. Do not publish personal documents or hardcode secrets.

## Español

1. Ramas de features desde develop; PR revisado con todos los checks verdes; promoción a main mediante PR.
2. Settings → Rules → Rulesets o protección de ramas: exigir PR y checks exitosos de CI y Security en develop/main después de la primera ejecución exitosa. Bloquear force push y borrado. Para un solo desarrollador, no exigir un segundo revisor si no hay uno disponible; aprovechar revisión humana cuando exista. No permitir bypass para cambios normales.
3. Settings → Security: activar Dependency graph y alertas/actualizaciones de Dependabot. npm audit verifica el lockfile independientemente del gráfico; el check de GitHub dependency-review podrá añadirse cuando el gráfico esté habilitado y probado. CodeQL y escaneo de secretos por PR/push y semanal.
4. La preparación Android verifica SHA-256 oficial del wrapper Gradle y de la distribución. Al actualizar Capacitor/Gradle, revisá y actualizá también estas huellas. ESLint 9 queda fijado por compatibilidad con los peers actuales de Next; migrar a ESLint 10 cuando los plugins lo soporten.
5. Configurar ambiente android-release restringido a main, con secretos de firma del propietario según [firma](android-release-signing.md#español). No ejecutar firma desde PR. Compilación sin secretos; firma aislada. Nunca publicar claves ni documentos reales.
6. Aceptación física: instalar APK firmado, abrir offline, probar ES/EN y actualizar a una segunda versión firmada sin desinstalar. CI comprueba compilación, recursos, paquete/versión/certificado; no equivale a probar la WebView en el teléfono.
7. Antes de permitir documentos reales: definir almacenamiento, amenazas, validación de archivos, permisos mínimos, privacidad y respaldos, además de pruebas de entradas corruptas y exceso de tamaño. No publicar documentos ni secretos.

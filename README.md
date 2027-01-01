# Handy Docs

[English](#english) · [Español](#español)

## English

Use the **+** button beside the language selector to create a category, or the existing New category button.

Handy Docs is a Next.js App Router + TypeScript foundation for a personal document app. It now supports bilingual category and subcategory management (HD01): create, list, rename, move subcategories between categories, and delete with confirmation. Names are normalized, unique within each level, and generic names only should be used until encryption and backup are implemented. A category containing subcategories cannot be deleted until they are moved or removed. The catalog is stored offline in IndexedDB; clearing app/browser data removes it. Local import and editable document metadata now support PDF, Word (.doc/.docx), JPEG, PNG and WebP (20 MiB each), optional expiry, categorized/uncategorized assignment and confirmed duplicate replacement. IndexedDB stores separate metadata and Blob copies transactionally; original files are untouched. Format screening is not malware validation. Do not use sensitive real documents before HD07 encryption, lock and backup. Tap a document to preview PDF pages/images offline, or explicitly open it in a compatible Android viewer (browser downloads a copy). Browse categories and subcategories. The chosen app can keep its own copy. Sharing and encrypted backups remain pending. No accounts, external APIs, telemetry or AI calls.

### Development

- Node.js 24 and npm; for Android, JDK 21 and Android SDK 36/build-tools 36.0.0 (Android Studio provides SDK tools).
- Install locked dependencies: `npm ci --ignore-scripts`.
- Run web development: `npm run dev` (http://localhost:3000).
- Run `npm run lint`, `npm run typecheck`, `npm test`.
- `npm run build` produces `out/`; `npm run check:export` checks local assets.
- Disable Next.js build/development telemetry locally using `NEXT_TELEMETRY_DISABLED=1` as an environment variable (CI already does this).

### Android

`npm run android:apk` builds static web assets, creates/syncs the generated Android project, configures privacy and version metadata, and builds the debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`. `npm run android:prepare` prepares without assembling, then `npm run android:open` opens Android Studio. The generated Android directory is ignored: deliberate native extensions should move into versioned source/templates in a separate PR.

For normal installation and future updates use **Android release APK**, run from main after setting up [permanent signing](docs/android-release-signing.md#english). Release ID is `dev.fabesa.handydocs`; debug is `dev.fabesa.handydocs.debug`. Debug APKs are test-only and can coexist with release. Do not install unsigned intermediate artifacts. Verify both jobs and download only the final signed artifact. No Google Play required for direct APK installation.

The app bundles local HTML/CSS/JS with Capacitor. No Next.js server is packaged inside the phone: runtime SSR, API routes, server actions and remote launch are unsupported in the offline app. Add functionality using client-side modules and native bridges when necessary; consider a separately hosted authenticated API only if required later. Static assets can be deployed at a web host's root; subpath hosting requires separate basePath configuration and testing. Official [Next.js static export](https://nextjs.org/docs/app/guides/static-exports) and [Capacitor Android](https://capacitorjs.com/docs/v8/android) documentation.

### DevSecOps

See [pipeline and repository setup](docs/devsecops.md#english). `develop` is integration; feature branches use PRs there, then promote to `main` when approved. CI checks lint, types, tests, web export, Android debug and unsigned release. Security checks npm audit (high/critical fail), CodeQL and secrets; Dependabot targets develop. Signed release secrets stay in a separate main-only environment. Initial platform build and signing are separate from physical Android acceptance.

## Español

Usá el botón **+** junto al selector de idioma para crear una categoría, o el botón Nueva categoría.

Base Next.js App Router + TypeScript para una aplicación personal de documentos. Ya permite gestionar categorías y subcategorías (HD01) en ambos idiomas: crear, consultar, renombrar, mover subcategorías entre categorías y eliminar previa confirmación. Los nombres se normalizan y son únicos en su nivel; usá exclusivamente nombres genéricos mientras se implementa cifrado y respaldo. Una categoría con subcategorías no se puede borrar hasta moverlas o eliminarlas. El catálogo se guarda sin conexión en IndexedDB; borrar los datos de la app o navegador lo elimina. Importación local PDF, Word (.doc/.docx), JPEG, PNG y WebP (20 MiB por archivo), nombre editable, vencimiento opcional, clasificación y reemplazo de duplicados confirmado. IndexedDB almacena metadatos y copias Blob en una transacción; no modifica originales. La detección de formato no es un antivirus. No usar archivos sensibles reales hasta HD07 (cifrado, bloqueo y respaldo). Tocá un documento para ver PDF por páginas o imágenes sin conexión, o abrilo expresamente en una aplicación compatible de Android (web descarga una copia). Navegá categorías y subcategorías. La aplicación elegida puede guardar su propia copia. Compartir y respaldo cifrado siguen pendientes. No hay cuentas, API externa, telemetría ni IA.

### Desarrollo

- Node.js 24 y npm; para Android, JDK 21, SDK 36/build-tools 36.0.0 (Android Studio incluye herramientas SDK).
- `npm ci --ignore-scripts`, después `npm run dev` (http://localhost:3000).
- `npm run lint`, `npm run typecheck`, `npm test`.
- `npm run build` genera `out/`; `npm run check:export` verifica los recursos locales.
- Desactivá telemetría de Next en desarrollo/compilación con la variable de ambiente `NEXT_TELEMETRY_DISABLED=1` (CI ya lo hace).

### Android

`npm run android:apk` compila la web estática, crea/sincroniza Android, configura privacidad y versión, y genera `android/app/build/outputs/apk/debug/app-debug.apk`. `npm run android:prepare` prepara sin compilar; `npm run android:open` abre Android Studio. El directorio Android generado se ignora; cualquier extensión nativa específica deberá versionarse en código/plantillas revisadas.

Para instalar normalmente y actualizar usá **Android release APK** desde main, después de configurar la [firma permanente](docs/android-release-signing.md#español). Identificador release `dev.fabesa.handydocs`; debug `dev.fabesa.handydocs.debug`. Debug solo para pruebas y puede coexistir. Descargá únicamente el artefacto final firmado cuando ambos jobs pasen. No se requiere Google Play.

Capacitor empaqueta HTML/CSS/JS locales. No hay servidor Next.js ejecutándose en el teléfono; SSR dinámico, API routes, server actions y carga de URL remota no funcionan en el APK offline. Usaremos módulos cliente y extensiones nativas cuando se necesiten; una API separada y autenticada se evaluará si se requiere. La web estática puede alojarse en la raíz de un host; para subdirectorios hace falta basePath y pruebas aparte. [Next.js exportación estática](https://nextjs.org/docs/app/guides/static-exports) · [Capacitor Android](https://capacitorjs.com/docs/v8/android).

### DevSecOps

[Configuración del pipeline y repositorio](docs/devsecops.md#español). `develop` para integración; ramas feature con PR hacia develop y promoción a main previa aprobación. CI verifica lint, tipos, pruebas, export web y APK debug/release sin firmar. Seguridad: npm audit (falla en alta/crítica), CodeQL y secretos; Dependabot apunta a develop. Firma aislada en ambiente main-only. Compilar no equivale a probar en Android físico.

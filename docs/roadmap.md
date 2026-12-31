# Handy Docs — initial product roadmap / Hoja de ruta inicial

[English](#english) · [Español](#español)

## English

### Purpose

A personal, offline-first document organizer for keeping important documents at hand. Instead of remembering a file's original directory, find it by category, subcategory, name or search, open it, and deliberately share it when requested. The first release targets Android with the existing Next.js/Capacitor foundation. No account, cloud upload, AI, OCR, or remote server is required.

### Initial MVP

| ID | Feature | Acceptance criteria |
|---|---|---|
| HD01 | Categories and subcategories | Create, rename, view and delete categories; each category can contain subcategories (two levels in MVP). A document may be assigned a category and optionally a subcategory, or remain in Uncategorized for quick capture. The subcategory must belong to the selected category. Rename and move without affecting document files. Deleting a non-empty category/subcategory requires moving documents to another valid location or Uncategorized; never cascade-delete documents. |
| HD02 | Import files | Import an existing PDF, Word document (.docx or .doc), or supported image (JPEG, PNG, WebP) from Android's system picker/gallery. Keep a managed **copy** inside private app storage; do not move/delete the original nor rely on its path. Validate format/content, size and available storage; show an actionable error on unsupported or invalid input. Import multiple items in a later iteration unless specifically agreed. |
| HD03 | Document profile | Required display name (suggested from original filename, editable), file, optional category/subcategory, optional notes/description, **fully optional expiration date**, created/modified dates, file type and size. No expiry date is a valid state; it is never treated as expired or due. Allow edits to metadata and replacement of the stored file after confirmation; keep metadata and leave the original external file untouched. |
| HD04 | List and find | Phone-first screen shows recently accessed documents and category shortcuts; browse category/subcategory, search names and metadata, filter by type and expiry, sort by name, recent or expiry. Favorites/pinned documents are a useful small addition. No OCR/full-text claims. Search works locally with no connectivity. |
| HD05 | Open and share | Preview supported images and PDFs offline (validate the chosen PDF viewer); allow opening Word and unsupported previews in a compatible installed app through Android's share/open mechanisms. A compatible external app is required for Word viewing/editing; Handy Docs is an organizer, not an office editor. Explicit share action for the selected file only; no automatic sending or externally public URLs. |
| HD06 | Expiration | Optional calendar date, editable or removable. Show separate states: no date, valid, approaching expiry (proposed 30 days), expires today, expired. A document is still accessible after expiring. Interpret as the user's local calendar day; avoid time-zone shifts. Native local reminder scheduling (e.g., 30/7/1 days) can follow once agreed; no notifications for a document without a date. |
| HD07 | Data protection and recovery | Before using real identity, medical or financial documents, implement and verify app-private persistent storage, appropriate encryption at rest for document bytes **and sensitive metadata**, user-controlled app unlock, secure file sharing with short-lived grants/copies, and encrypted manual backup/restore. Preserve data through signed APK updates. Explicit confirmation for permanent deletion/restore, no unintended overwrite. No real documents in tests, logs, repo or analytics. |

**Proposed initial defaults and classification examples:** Personal identification → ID/passport/license; Vehicle → registration/insurance/inspection; Health → exams/vaccines; Family → school/certificates; Work → contracts/certifications. These are examples only; users create, rename and organize their own categories in either language. Do not prefill personal information or force a category on import.

### HD01 status

Implemented category/subcategory CRUD with persistent IndexedDB catalog, Unicode-normalized case-insensitive names, two-level hierarchy, safe move, explicit deletion confirmation, and prevention of deleting a category with children. Limits: 200 categories, 2,000 subcategories total, 80 characters per name. Uncategorized is reserved. Use generic category labels only until HD07 protection and recovery. Document assignment/reassignment and metadata/search remain pending for later features; this version stores no documents. Before HD02/HD03 real data, migrate the unencrypted catalog transactionally into the protected metadata store and preserve IDs.

### HD02/HD03 implementation
Local picker/camera input (availability depends on device), metadata editing, optional expiry/status, document listing and confirmed duplicate replacement are implemented for PDF, Word, JPEG, PNG and WebP up to 20 MiB each. IndexedDB v2 migrates v1 categories in place; separate Blob and metadata stores share transactions. This is a synthetic-data prototype, not encrypted storage. Preview/share, file integrity hashing, encrypted native storage and backup are pending.

### HD05 implementation
Tap a document for offline PDF page rendering (bundled PDF.js worker/fonts) or image preview; Word and any unsupported preview can open via explicit Android app chooser or web download. Browse all, uncategorized, category and subcategory locations. Android passes a read-only grant to a dedicated private cache content URI, with 20 MiB bounded chunks/100 MiB cache and 24-hour cleanup on app launch/next open. The chosen app may retain a copy; HD07 protection and backup remain pending.

### Data model and implementation boundaries

- Category: id, name, timestamps. Subcategory: id, categoryId, name, timestamps. Unique normalized names within parent; independent of UI language.
- Document: id, name, categoryId nullable, subcategoryId nullable, description nullable, expiryDate nullable (ISO calendar date), fileId, createdAt, updatedAt, lastOpenedAt nullable, favorite boolean.
- File: random internal identifier/path, original name, validated MIME/format, byte size, integrity hash, createdAt. No arbitrary user-supplied filesystem path; use authorized system picker, stream copies and encrypt rather than storing large base64 JSON blobs in localStorage.
- Local database for metadata (choose storage after evaluating Android native bridge and encryption). Native private file storage for blobs; keep only necessary UI state in localStorage. Treat all imported content as untrusted. External viewer/share may create a copy outside the app's control; inform user and avoid leaving plaintext temp files.
- Design bounded file sizes, storage-full recovery and transaction-like import/replacement/deletion (never report success before file and metadata are durably saved). A backup must preserve categories, relationships, bytes, dates and integrity; validate before restore, preserve current data on cancel/failure. Do not silently enable OS/cloud backups. The encrypted backup must have a recovery mechanism independent of device-only keys. Encrypt keys using Android's secure key storage; app unlock alone is not equivalent to encryption.
- Support ES/EN and native APK offline throughout. Web version can use synthetic data for development; no claim of equivalent security to native Android without validation.

### Implementation order

1. Merge and verify initial DevSecOps foundation (PR #1), then implement category/subcategory CRUD plus document metadata and search with synthetic fixtures.
2. Integrate Android system picker, secure private file handling, validate and import supported types. Add open/share and edit/delete workflows.
3. Optional expiration and status/search filters; later native local notifications if approved.
4. App lock, at-rest encryption and encrypted backup/restore, including physical-device, storage-full, tampered-file, key/recovery and update/restore tests. This is a release gate **before storing real sensitive documents**, not a claim of already implemented security.
5. Later enhancements: camera scan, multi-page PDF, OCR search (prefer on-device), opt-in reminders, multiple documents per group, protected sync after explicit architecture/privacy review.

## Español

### Objetivo

Archivador personal para tener documentos importantes a mano, incluso sin conexión. En vez de recordar la carpeta original, encontrá cada documento por categoría, subcategoría, nombre o búsqueda, abrilo y compartilo solamente cuando lo necesités. La primera versión apunta a Android con la base Next.js/Capacitor existente. No requiere cuenta, subida a la nube, IA, OCR ni servidor remoto.

### MVP inicial

| ID | Funcionalidad | Criterios de aceptación |
|---|---|---|
| HD01 | Categorías y subcategorías | Crear, editar nombre, consultar y eliminar categorías; cada categoría puede tener subcategorías (dos niveles en el MVP). Un documento puede tener categoría y opcionalmente subcategoría, o quedar Sin categoría para importarlo rápido. La subcategoría debe pertenecer a su categoría. Renombrar o mover no cambia archivos. Para eliminar categorías con documentos, permitir reasignarlos a otra ubicación válida o Sin categoría; nunca borrar documentos en cascada. |
| HD02 | Importar archivos | Importar un PDF, documento Word (.docx o .doc) o imagen compatible (JPEG, PNG, WebP) desde el selector de archivos/galería de Android. Guardar una **copia** administrada en el almacenamiento privado de la app; no mover, borrar ni depender de la ruta original. Validar formato/contenido, tamaño y espacio disponible; indicar el motivo si no se puede importar. Importación múltiple en una iteración posterior salvo que se acuerde. |
| HD03 | Perfil del documento | Nombre visible requerido (sugerido a partir del archivo, editable), archivo, categoría/subcategoría opcionales, descripción/notas opcionales, **fecha de expiración totalmente opcional**, fechas de creación/modificación, tipo y tamaño. Si no tiene expiración se muestra Sin vencimiento y no aparece como vencido ni próximo a vencer. Editar metadatos y reemplazar el archivo almacenado previa confirmación, manteniendo la información y sin tocar el archivo original. |
| HD04 | Consultar y encontrar | Inicio pensado para celular: documentos abiertos recientemente y accesos a categorías; navegar categoría/subcategoría, buscar nombre y metadatos, filtrar por tipo y vencimiento, ordenar por nombre, recientes o fecha de expiración. Favoritos/fijados son una mejora pequeña útil. Sin prometer OCR ni búsqueda en el contenido. Búsqueda local sin conexión. |
| HD05 | Abrir y compartir | Vista previa offline de imágenes y PDFs compatibles (validar el visor elegido); abrir Word y archivos sin vista previa mediante una aplicación compatible instalada y las opciones de Android. Se requiere una app externa para visualizar/editar Word; Handy Docs no es editor de Office. Compartir explícitamente solo el documento seleccionado, sin envíos automáticos ni enlaces públicos. |
| HD06 | Vencimiento | Fecha calendario opcional, editable o eliminable. Estados separados: sin vencimiento, vigente, próximo a vencer (propuesta: 30 días), vence hoy, vencido. Siempre se puede abrir el documento aunque esté vencido. Interpretar como fecha local sin cambios por zona horaria. Recordatorios nativos (por ejemplo, 30/7/1 días) en una etapa posterior si se aprueban; jamás para documentos sin fecha. |
| HD07 | Protección y recuperación | Antes de guardar documentos reales de identificación, salud o financieros, implementar y verificar almacenamiento privado persistente, cifrado en reposo adecuado tanto de archivos **como de metadatos sensibles**, desbloqueo controlado por el usuario, compartir con permisos/copias temporales de duración limitada, respaldo manual cifrado y restauración validada. Conservar archivos al actualizar el APK firmado. Confirmar borrado definitivo/restauración, sin reemplazo accidental. Sin documentos reales en pruebas, repositorio, logs ni analítica. |

**Ejemplos de categorías editables:** Personal → cédula, pasaporte, licencia; Vehículos → marchamo, póliza, inspección; Salud → exámenes, vacunas; Familia → estudios, certificados; Trabajo → contratos, certificaciones. Son ejemplos, cada persona crea y cambia las categorías según sus necesidades. No llenar información personal automáticamente ni exigir una categoría para importar.

### Estado de HD01

CRUD de categorías y subcategorías implementado con catálogo persistente IndexedDB, nombres Unicode normalizados y sin distinción de mayúsculas, dos niveles, movimiento seguro, confirmación de borrado y prevención de eliminar categorías con subcategorías. Límites: 200 categorías, 2.000 subcategorías en total, 80 caracteres por nombre. Sin categoría se reserva. Usá solo nombres genéricos hasta HD07 de protección y recuperación. La asignación/reasignación de documentos y metadatos/búsqueda siguen pendientes; esta versión no guarda documentos. Antes de incorporar datos reales de HD02/HD03, migrar el catálogo sin cifrar transaccionalmente al almacén protegido y conservar IDs.

### Implementación HD02/HD03
Selector local/cámara según dispositivo, edición de metadatos, vencimiento opcional/estado, listado y reemplazo de duplicados confirmado implementados para PDF, Word, JPEG, PNG y WebP hasta 20 MiB. IndexedDB v2 conserva categorías v1; metadatos y Blob separados comparten transacciones. Prototipo para datos ficticios, sin cifrado. Pendientes vista previa, compartir, hash de integridad, almacenamiento nativo cifrado y respaldo.

### Implementación HD05
Tocá documentos PDF e imágenes para vista previa local; PDF.js incluye trabajador y fuentes sin CDN. Word y formatos no visualizables pueden abrirse con el selector Android (URI de contenido con permiso temporal de lectura, copia privada y purga al abrir/iniciar tras 24 horas), o descargarse en web. Se pueden explorar todos, sin categoría, categorías y subcategorías. HD07 sigue pendiente.

### Modelo e implementación

- Categoría: id, nombre y fechas. Subcategoría: id, categoryId, nombre y fechas. Nombres normalizados únicos en su nivel, sin depender del idioma.
- Documento: id, nombre, categoryId nullable, subcategoryId nullable, descripción nullable, expiryDate nullable (ISO fecha calendario), fileId, fecha de creación/modificación, último acceso nullable y favorito booleano.
- Archivo: identificador/ruta interna aleatoria, nombre original, MIME/formato validado, tamaño en bytes, hash de integridad, fecha de creación. Usar selector autorizado y copiar por streaming/cifrar; no guardar archivos grandes como base64 dentro de JSON/localStorage ni aceptar rutas arbitrarias del usuario.
- Base de datos local de metadatos (evaluar puente Android y cifrado); almacenamiento privado nativo para archivos. Solo estado de UI necesario en localStorage. Todo archivo importado se trata como no confiable. Un visor externo o compartir puede generar una copia fuera del control de Handy Docs; avisar y no dejar copias temporales en texto plano.
- Definir límites de tamaño, recuperación por espacio lleno y operaciones coherentes de importación/reemplazo/borrado; reportar éxito únicamente si archivo y metadatos se guardaron. Respaldo conserva categorías, relaciones, bytes, fechas e integridad; validar antes de restaurar, preservar datos si cancela o falla. No activar respaldos OS/nube automáticamente. La recuperación cifrada necesita una vía independiente de claves exclusivas del dispositivo. Usar almacenamiento seguro de claves Android; bloqueo de app por sí solo no equivale a cifrado.
- ES/EN y APK offline desde el principio. Usar datos ficticios en web/desarrollo; no declarar seguridad equivalente a Android sin validarla.

### Orden de implementación propuesto

1. Integrar y verificar la base DevSecOps (PR #1). CRUD de categorías y subcategorías, perfil de documento y búsqueda con datos sintéticos.
2. Selector de archivos Android, almacenamiento privado seguro, validación e importación de formatos. Flujos de abrir/compartir, edición y eliminación.
3. Fecha opcional de expiración y filtros/estados, luego avisos nativos si se aprueban.
4. Bloqueo de app, cifrado en reposo y respaldo/restauración cifrados; pruebas físicas, espacio lleno, manipulación de archivos, claves/recuperación y actualización/restauración. **Requisito para usar documentos sensibles reales**, no funcionalidad ya implementada.
5. Mejoras futuras: cámara/escaneo, PDF de varias páginas, OCR local, recordatorios opt-in, grupos de archivos y sincronización protegida solo después de definir arquitectura y privacidad.

Estado: HD01 (catálogo) implementado; asignación de documentos y HD02–HD07 pendientes. No contiene datos personales.

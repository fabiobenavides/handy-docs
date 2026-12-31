# Handy Docs repository guidance

- Open feature branches from develop; use PRs rather than directly pushing protected branches. Promote develop to main only with owner approval and all checks green.
- Run `npm ci --ignore-scripts`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run check:export` before proposing a PR.
- Preserve Next.js static export and Capacitor's bundled assets. Do not add runtime server routes, server actions, remote launch URLs, externally hosted runtime fonts or scripts without an explicit architecture decision.
- Never commit signing keys/passwords, real documents, secrets, or personal data. Treat document imports as untrusted; later file processing must validate size, MIME/content, filenames and authorization. Keep user files local by default. Don't log document content or claim encryption until implemented and tested.
- No storage model, camera/file access, cloud sync, accounts, analytics or AI features until requirements are defined.
- Keep release identity dev.fabesa.handydocs and permanent owner certificate. Debug variant uses .debug. Never sign releases in a PR or run unreviewed code with signing secrets.

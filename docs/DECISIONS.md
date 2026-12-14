# Decisions

- New isolated project-athlete directory; root is empty and not a repository.
- React/TypeScript/Vite with local Dexie repository, Zod validation, no server or authentication.
- Hash navigation rather than server rewrite dependency. VITE_BASE_PATH supplies repository deployment path.
- Snapshot every started session; template edits append a version. Calendar selection alone creates no session.
- Keep jump cap after initial two weeks until explicit approval; never infer consent from time.
- Append-only XP adjustments preserve auditability. Achievements/records are derived and reconciled when source logs change.
- Original vector app mark, local assets, no licensed third-party artwork or remote dependency at runtime.
- Optional recovery, modified adherence and actual completion are different concepts.
- Use prompt-based PWA update, defer reload in active focus mode.
- Vite deployment reference: https://vite.dev/guide/static-deploy ; update reference: https://vite-pwa-org.netlify.app/guide/prompt-for-update.html (consulted 2026-12-14).

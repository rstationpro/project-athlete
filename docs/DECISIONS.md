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

## Initial design decisions

- Default settings: timezone `America/New_York`, weight unit `lb`, distance `cm`, nickname 运动员, sound/haptics/reminders off, overload step 2.5%, three-point achievement 40% on ≥30 attempts (`defaultSettings`).
- Exercise identity: IDs derive from the Chinese name's code points (`stableId`). Light warm-up variants (轻重量…) are separate exercises that reuse the main lift's coaching cue. The loading convention (single dumbbell / total / bodyweight) is inferred from the name.
- `短距离加速冲刺` (sprint) is a `jump`-kind task but is excluded from the default 2-set jump cap.
- Only `check` and `timed` tasks can be ticked complete directly; strength, shooting, handling, jump and game tasks need logged performance.
- Mission and daily XP are granted live while a session is still active. Adherence, streaks and the weekly bonus require the session to be finished.
- Weekly bonus = every Mon–Sat planned date in a Monday-based week has a finished, adherent session (safety skips count). The display week-start setting does not affect it. Sunday is never required.
- Sunday recovery tasks are all optional: its mission reward requires all of them, and it never earns the daily bonus.
- Per-side shooting targets are split evenly per side. A shooting PR needs a protocol and ≥20 attempts, and is keyed by attempt count.
- Records and achievements are fully re-derived on every mutation. Backup import ignores records and achievements from the file. An achievement loses `unlockedAt` if its progress later falls below target (e.g. after undo).
- "Reduced volume" removes one set from every multi-set task. The time budget is only advisory (a notice); no tasks are removed automatically.
- Sessions can be started for today or past dates (retro-logging), never future dates. Rescheduling moves only unstarted plans, onto recovery or empty days.
- Replacing an exercise is allowed only before anything is logged for it.
- Saving a plan creates a new version and points the current cycle at it. Existing sessions keep their snapshots.
- Strength suggestion: the last two finished sessions of the same exercise, every set at the top of the rep range, RIR ≥2, technique OK and the same weight. It is shown as text only and never applied.
- Weekly body-weight average is shown only for weeks with ≥3 entries.

## Open questions

- Phase numbering: the requested "PRODUCT_SPEC.md section 25" does not exist. Progress is tracked against `IMPLEMENTATION_PLAN.md` phases 0–7 until a fuller spec is supplied.
- Defaults `America/New_York` and `lb` for a Simplified Chinese app: keep, or switch to e.g. `Asia/Shanghai` and `kg`?
- Sprint excluded from the 2-set jump cap (above): confirm.
- Mission XP granted before the session is finished (above): confirm.

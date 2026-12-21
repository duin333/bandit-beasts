---
description: Mandatory per-task >80% acceptance audit, visual capture, and docs/review reporting gate for Bandit Beasts.
---

# Bandit Beasts — Workspace Rules

## Per-Task Acceptance & Review Gate (`tasks/todo.md`)

Before marking **any** task `[x]` in `tasks/todo.md` (or moving to the next task):

1. **Capture Real Evidence:**
   - Run the task's required verification commands (`typecheck`, unit/integration tests, build).
   - If the task affects visuals, 3D maps, shaders, UI, or runtime behavior, capture actual screenshots/renders and performance metrics (draw calls, triangles, console/shader errors).
2. **Enforce `> 80%` Acceptance Threshold:**
   - Audit every acceptance criterion in `tasks/todo.md` and the corresponding spec.
   - Estimate objective completion against all criteria. If the result is **`≤ 80%`** (e.g., visible defects, missing landmarks, clipped geometry, unverified edge cases, or incomplete requirements), **do NOT mark the task `[x]`** — fix every gap thoroughly and re-capture until acceptance is cleanly **`> 80%`** (target 95–100%).
3. **Archive Visual Report in `docs/review/`:**
   - Save captured screenshots and a concise markdown review report inside `docs/review/<task-id>/` (e.g., `docs/review/A06-cam-ranh/report.md` + `*.png`, or `docs/review/checkpoint-a1/` for batch checkpoints).
   - Each report must list: acceptance checklist & estimated score (`> 80%`), verification command results, renderer/perf metrics (if applicable), embedded screenshots, and any minor remaining polish notes.

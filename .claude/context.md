# Project Context

## Active decisions

- IDs are `string` throughout — the backend emits Java `long` values that exceed JS
  `Number.MAX_SAFE_INTEGER`. Safe-parsing happens in `src/lib/api.ts` via regex before
  `JSON.parse`. Never cast IDs with `Number()`.

- Color scheme is dark slate + emerald (changed from violet). Accent is `emerald-600`.
  Background gradient: `from-[#060a06] via-[#0d1a0f] to-[#060a06]`.

- Drawer/sidebar animation uses `element.style.transform`, NOT Tailwind translate classes.
  Tailwind v4 won't generate classes that only appear in `classList.add()` calls.

- Settings panel backdrop has `pointer-events-none` — `backdrop-blur` on a fixed inset-0
  overlay intercepts pointer events even at lower z-index. Outside-click detection uses a
  document click listener instead.

- Orders and users have no list endpoint in the Petstore API. Both are tracked in
  `sessionStorage` (`known_order_ids`, `known_usernames`).

## Environment

- `.env` is gitignored. Copy `.env.example` and fill in values.
- Default backend: `http://localhost:7070/api/v3`
- Default API key comes from `VITE_API_KEY` env var (falls back to empty string)

## Sync checklist — update CLAUDE.md when you:
- Add a new page or component (update File map)
- Change the color scheme or design tokens (update Design system)
- Add a new gotcha or architectural constraint (add to Critical gotchas)
- Change how IDs, auth, or API calls work (update Architecture patterns)
- Add a new environment variable (update Environment variables section)

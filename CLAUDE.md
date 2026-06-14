# CLAUDE.md — Petstore UI

Plain TypeScript + Vite 5 + Tailwind CSS v4 admin panel for the Petstore v3 API.
**No framework** — hand-rolled signals, hash router, DOM-direct components.

## Dev commands

```bash
npm run dev        # Vite dev server → http://localhost:5173
npx tsc --noEmit   # Type-check (run before every commit)
npm run build      # Production build → dist/
```

## Stack

| Concern | Choice |
|---|---|
| Bundler | Vite 5 + TypeScript (strict) |
| Styling | Tailwind CSS v4 — plugin via `@tailwindcss/vite`, no config file, no postcss |
| CSS entry | `src/style.css` — just `@import "tailwindcss"` + font + resets |
| Reactivity | `src/lib/signal.ts` — `signal()`, `effect()`, `computed()` |
| Routing | `src/lib/router.ts` — hash-based (`#/pets`, `#/store`, `#/users`) |
| HTTP | `src/lib/api.ts` — typed `get/post/put/del/postForm/getText` wrappers |
| State | `src/state/app.ts` — `appState.baseUrl` + `appState.apiKey` signals, localStorage-persisted |
| Backend | Javalin 7 + MongoDB at `http://localhost:7070/api/v3` |
| Auth | `X-API-KEY` header — set in settings panel, read from `appState.apiKey` |

## File map

```
src/
├── main.ts                   # App shell: sidebar, nav, hamburger, router wiring
├── style.css                 # Tailwind import + Inter font + box-sizing reset
├── lib/
│   ├── signal.ts             # signal() / effect() / computed() — ~80 lines, no deps
│   ├── router.ts             # router.on() / router.init() / router.navigate()
│   └── api.ts                # Fetch wrapper; injects baseUrl + X-API-KEY; safe-parses int64
├── state/
│   └── app.ts                # appState.baseUrl + appState.apiKey signals
├── api/
│   ├── pets.ts               # getPetsByStatus / getPetById / addPet / updatePet / deletePet / uploadPetImage (octet-stream)
│   ├── store.ts              # getInventory / placeOrder / getOrderById / deleteOrder
│   └── users.ts              # createUser / getUserByName / updateUser / deleteUser / login / logout
├── components/
│   ├── badge.ts              # badge(status) → HTML string with status colours
│   ├── toast.ts              # toast.success/error/info — singleton, bottom-right
│   ├── modal.ts              # openModal({ title, body, footer, onClose }) → { close, container }
│   ├── table.ts              # buildTable / buildTableSkeleton / buildCardList — HTML string builders
│   └── settings-panel.ts     # Slide-out drawer: URL presets + custom input + API key
└── pages/
    ├── pets.ts               # export mount(container) + unmount() — full pet CRUD
    ├── store.ts              # export mount(container) + unmount() — inventory cards + orders
    └── users.ts              # export mount(container) + unmount() — user CRUD + login/logout
```

## Architecture patterns

### Signals
```ts
import { signal, effect } from './lib/signal'
const count = signal(0)
effect(() => { console.log(count.get()) })  // runs immediately and on every set()
count.set(1)  // triggers effect
```
`effect()` returns a dispose function. `computed()` returns a read-only signal.

### Pages (mount/unmount lifecycle)
Every page exports exactly two functions:
```ts
export function mount(container: HTMLElement): void { /* render + wire events */ }
export function unmount(): void { /* abort fetches, closeAllModals() */ }
```
The router calls `unmount()` before navigating away, then `mount(container)` for the next page.
Pages use an `AbortController` at module scope for in-flight fetch cancellation.

### Components
Components return **HTML strings** (for `innerHTML`) or DOM nodes. They never manage their own
mount point — callers control where they go. Exception: `toast` and `settings-panel` append
to `document.body` themselves (singletons).

### API calls
All API calls return `ApiResult<T> = { data: T, error: null } | { data: null, error: string }`.
Never throw. Pages always check `if (error) { toast.error(error); return }`.

```ts
const { data, error } = await getPetsByStatus('available')
if (error) { toast.error(error); return }
// data is Pet[] here
```

### ID tracking (no list endpoints)
The Petstore API has no "list all orders" or "list all users" endpoints.
- **Orders**: tracked in `sessionStorage` (`known_order_ids`) — add on `placeOrder`, remove on `deleteOrder`.
- **Users**: tracked in `sessionStorage` (`known_usernames`) — pre-seeded with common test names.

## Design system

| Token | Value |
|---|---|
| Background | `from-[#060a06] via-[#0d1a0f] to-[#060a06]` (dark slate-green gradient) |
| Glass panel | `bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl` |
| Sidebar | `bg-white/5 backdrop-blur-xl border-r border-white/10` |
| Accent (buttons, active state) | `emerald-600` / `emerald-500` hover |
| Text | `text-white` primary · `text-white/70` secondary · `text-white/40` muted |
| Status: available | `bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30` |
| Status: pending | `bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30` |
| Status: sold | `bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30` |
| Mobile breakpoint | `md` = 768px — below this: off-canvas sidebar, card lists, full-screen modals |

## Pet schema (live backend — check `/openapi`)

- **No `photoUrls`** — replaced by `photoBase64?: string` (single base64 string stored in MongoDB)
- **`uploadImage` is `multipart/form-data`, field name `"file"`** — despite the OpenAPI annotation saying `application/octet-stream`, the Javalin handler calls `ctx.uploadedFile("file")` which requires multipart. Uses `postForm()` with `FormData.append('file', file)`.
- **`PetStatus` is uppercase from the API** — `AVAILABLE / PENDING / SOLD`. Our internal filter values and form selects stay lowercase (`available / pending / sold`). `badge()` normalises with `.toLowerCase()` before switching. `petFormHtml()` normalises with `.toLowerCase()` when pre-filling the select.

## Critical gotchas

### Tailwind v4 — dynamic class strings are NOT generated
Tailwind v4 scans source files at build time. Classes added **only** via `classList.add()` in JS
will not be in the generated CSS. Use **`element.style.transform`** (or other inline styles) instead
of toggling translate classes.

```ts
// ❌ translate-x-0 won't be in CSS if never written in a source file
drawer.classList.add('translate-x-0')

// ✅ inline style always works
drawer.style.transform = 'translateX(0)'
```
This pattern is used for the sidebar (main.ts) and the settings drawer (settings-panel.ts).

### backdrop-blur on a fixed overlay blocks child pointer events
`backdrop-filter: blur()` on a `fixed inset-0` element creates a compositing layer that captures
pointer events in Chrome and Safari — even when sibling elements have higher `z-index`.

```ts
// ❌ backdrop-blur-sm blocks clicks on children of higher-z elements
backdrop.className = 'fixed inset-0 z-20 bg-black/20 backdrop-blur-sm'

// ✅ pointer-events-none + document click listener for outside-click-to-close
backdrop.className = 'fixed inset-0 z-20 bg-black/20 pointer-events-none'
document.addEventListener('click', (e) => {
  if (isOpen && !drawer.contains(e.target as Node)) close()
})
triggerBtn.addEventListener('click', (e) => { e.stopPropagation(); toggle() })
```

### int64 IDs lose precision in JSON.parse
The backend uses Java `long` IDs which can exceed `Number.MAX_SAFE_INTEGER` (2^53−1).
`JSON.parse('{"id":7281654362742761859}')` silently gives `7281654362742761000`.

**Fix lives in `src/lib/api.ts`**: before parsing, a regex replaces 16+ digit integers
with quoted strings. All `id` fields in types are therefore `string`, not `number`.
Never cast IDs to `Number()` — use them as strings throughout.

### Environment variables
Defaults come from `.env` (gitignored). Template is `.env.example`:
```
VITE_API_KEY=your-api-key-here
VITE_BASE_URL=http://localhost:7070/api/v3
```
Variables must be prefixed `VITE_` to be exposed to client code via `import.meta.env`.

## Backend (petstore-sync)

Sibling project at `../petstore-sync`. Implements OpenAPI Petstore v3 spec.

| Variable | Default |
|---|---|
| `MONGO_URI` | MongoDB Atlas connection string |
| `API_KEY` | `special-key` |
| `PORT` | `7070` |

Routes are prefixed `/api/v3`. Protected routes require `X-API-KEY` header.

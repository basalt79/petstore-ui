# petstore-ui

A minimal, framework-free admin UI for the Javalin Petstore API.

## Stack

| Layer | Technology |
|---|---|
| Build tool | [Vite 5](https://vite.dev/) |
| Language | TypeScript (strict) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) via `@tailwindcss/vite` |
| Reactivity | Hand-rolled signal/effect system |
| Routing | Hash-based SPA router (no library) |
| Font | Inter via `@fontsource/inter` |

No React, Vue, Svelte, or any other UI framework.

## Architecture decisions

### Why no framework

The UI is a thin admin panel over a REST API. The component tree is shallow and the
state model is simple — a framework would add more complexity than it removes. A small
custom reactive system and a hash router give full control over bundle size and
behaviour without the overhead of a virtual DOM or hydration lifecycle.

### How signals work

A _signal_ is a reactive value container: `signal(initialValue)` returns an object with
`.get()` and `.set()` methods. An _effect_ is a function that is re-run automatically
whenever any signal it reads changes.

Internally, each `get()` call during an active effect registers the signal as a
dependency of that effect. When `.set()` is called with a new value the signal notifies
all registered effects, which re-run and re-register fresh dependencies. This is the
same pull-based dependency-tracking model used by Solid.js and Vue's composition API,
just without the framework layer on top.

### How hash routing works

All navigation uses URL fragments (`#/pets`, `#/store`, `#/users`). The router listens
to the `hashchange` event and the initial `load` event, extracts the path after `#`,
matches it against a route table, and renders the matched view into the `#app` element.
No server configuration is needed — the server always serves `index.html` regardless of
the fragment, and the browser never sends the fragment to the server.

## Project structure

```
petstore-ui/
├── README.md
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
├── .gitignore
└── src/
    ├── main.ts        # Entry point — mounts app shell, starts router
    └── style.css      # Tailwind base + Inter font + global resets
```

As the project grows the `src/` directory will also contain:

```
src/
├── lib/
│   ├── signal.ts      # signal() and effect() primitives
│   ├── router.ts      # Hash-based SPA router
│   └── api.ts         # Fetch wrapper with X-API-KEY header injection
├── state/
│   └── settings.ts    # Backend URL and API key signals (persisted to localStorage)
├── api/
│   ├── pets.ts        # Pets endpoint calls
│   ├── store.ts       # Store/inventory endpoint calls
│   └── users.ts       # Users endpoint calls
├── components/
│   ├── badge.ts       # Status badge
│   ├── toast.ts       # Notification toasts
│   ├── modal.ts       # Confirmation/edit modal
│   ├── table.ts       # Sortable data table
│   └── settings-panel.ts  # Backend URL switcher
└── pages/
    ├── pets.ts        # Pets CRUD page
    ├── store.ts       # Store inventory page
    └── users.ts       # Users management page
```

## How to run

```bash
npm install
npm run dev
```

The dev server starts on `http://localhost:5173` by default. The app connects to the
backend API at `http://localhost:7070/api/v3` by default. You can change this at runtime
via the settings panel in the UI.

## Features

- **Backend URL switching** — a settings panel (gear icon in the sidebar) lets you pick
  from two preset URLs (local dev and a hosted instance) or enter any custom URL. The
  choice is persisted to `localStorage`.
- **API key authentication** — every request includes an `X-API-KEY` header. The key is
  configurable from the settings panel and also persisted to `localStorage`.
- **Full mobile support** — on narrow viewports the sidebar collapses to an off-canvas
  drawer toggled by a hamburger button. Data tables switch to card-list layout on mobile.

## Backend

The backend is a [Javalin 7](https://javalin.io/) application backed by MongoDB that
implements the [OpenAPI Petstore v3](https://petstore3.swagger.io/) spec at the
`/api/v3` prefix. Authentication is via the `X-API-KEY` request header.

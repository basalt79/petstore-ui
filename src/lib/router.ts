// Hash-based SPA router

interface Page {
  mount(container: HTMLElement): void
  unmount(): void
}

interface Route {
  path: string
  page: Page
}

const routes: Route[] = []
let currentPage: Page | null = null
let currentPath = ''
let routerContainer: HTMLElement | null = null

function normalisePath(hash: string): string {
  // Strip leading '#' and ensure leading '/'
  const stripped = hash.startsWith('#') ? hash.slice(1) : hash
  return stripped.startsWith('/') ? stripped : `/${stripped}`
}

function resolve(path: string): void {
  if (!routerContainer) return

  // Unmount previous page
  if (currentPage) {
    currentPage.unmount()
    currentPage = null
  }

  currentPath = path

  const route = routes.find((r) => r.path === path)
  if (route) {
    currentPage = route.page
    currentPage.mount(routerContainer)
  } else {
    const msg = document.createElement('div')
    msg.style.cssText = 'padding:2rem;color:#f87171;'
    msg.textContent = `404 — No route matches ${path}`
    routerContainer.replaceChildren(msg)
  }
}

export const router = {
  on(path: string, page: Page): void {
    routes.push({ path, page })
  },

  init(container: HTMLElement): void {
    routerContainer = container

    window.addEventListener('hashchange', () => {
      const path = normalisePath(location.hash || '#/')
      resolve(path)
    })

    // Mount current hash on init
    const initial = normalisePath(location.hash || '#/')
    resolve(initial)
  },

  navigate(path: string): void {
    location.hash = path
  },

  currentPath(): string {
    return currentPath
  },
}

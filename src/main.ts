import './style.css'
import { signal, effect } from './lib/signal'
import { router } from './lib/router'
import { appState } from './state/app'
import { createSettingsPanel } from './components/settings-panel'
import { mount as mountPets, unmount as unmountPets } from './pages/pets'
import { mount as mountStore, unmount as unmountStore } from './pages/store'
import { mount as mountUsers, unmount as unmountUsers } from './pages/users'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shortUrl(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

// ---------------------------------------------------------------------------
// Build the DOM structure
// ---------------------------------------------------------------------------

const app = document.getElementById('app')!

// Outer wrapper — full-screen gradient background
const wrapper = document.createElement('div')
wrapper.className = 'min-h-screen bg-gradient-to-br from-[#060a06] via-[#0d1a0f] to-[#060a06]'

// ── Sidebar ──────────────────────────────────────────────────────────────────
const sidebar = document.createElement('aside')
sidebar.className =
  'fixed left-0 top-0 h-full w-60 bg-white/5 backdrop-blur-xl border-r border-white/10 flex flex-col z-20 transition-transform duration-300'
// Start hidden on mobile; desktop uses md:translate-x-0 but we manage via JS/style
// We'll set the initial transform via inline style so Tailwind doesn't need to
// detect the dynamic class strings.
sidebar.style.transform = 'translateX(-100%)'

// Logo area
const logoArea = document.createElement('div')
logoArea.className = 'p-6 border-b border-white/10'
logoArea.innerHTML = `
  <div class="flex items-center gap-3">
    <span class="text-2xl">🐾</span>
    <div>
      <h1 class="text-white font-semibold text-sm">Petstore Admin</h1>
      <p class="text-white/40 text-xs">v3 API</p>
    </div>
  </div>
`

// Nav
const nav = document.createElement('nav')
nav.id = 'sidebar-nav'
nav.className = 'flex-1 p-4 flex flex-col gap-1'

// Footer: URL badge + settings gear
const sidebarFooter = document.createElement('div')
sidebarFooter.className = 'p-4 border-t border-white/10 flex items-center justify-between gap-2'

const urlBadge = document.createElement('div')
urlBadge.id = 'url-badge'
urlBadge.className = 'text-white/40 text-xs truncate flex-1'
urlBadge.textContent = shortUrl(appState.baseUrl.get())

sidebarFooter.appendChild(urlBadge)

sidebar.appendChild(logoArea)
sidebar.appendChild(nav)
sidebar.appendChild(sidebarFooter)

// ── Mobile backdrop ───────────────────────────────────────────────────────────
const mobileBackdrop = document.createElement('div')
mobileBackdrop.className = 'fixed inset-0 z-10 bg-black/20 backdrop-blur-sm hidden'

// ── Hamburger button ──────────────────────────────────────────────────────────
const hamburger = document.createElement('button')
hamburger.type = 'button'
hamburger.setAttribute('aria-label', 'Open navigation')
hamburger.className =
  'fixed top-4 left-4 z-30 md:hidden flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors'
hamburger.innerHTML = `
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
       fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round">
    <line x1="3" y1="6"  x2="21" y2="6"/>
    <line x1="3" y1="12" x2="21" y2="12"/>
    <line x1="3" y1="18" x2="21" y2="18"/>
  </svg>
`

// ── Main content ──────────────────────────────────────────────────────────────
const mainContent = document.createElement('main')
mainContent.className = 'md:ml-60 min-h-screen p-6 md:p-8'

wrapper.appendChild(sidebar)
wrapper.appendChild(mainContent)
app.appendChild(wrapper)
document.body.appendChild(mobileBackdrop)
document.body.appendChild(hamburger)

// ---------------------------------------------------------------------------
// Responsive: always show sidebar on ≥ md, hide on < md
// ---------------------------------------------------------------------------

function applyResponsiveSidebar(): void {
  if (window.innerWidth >= 768) {
    sidebar.style.transform = 'translateX(0)'
    mobileBackdrop.classList.add('hidden')
  } else {
    // Only collapse if we haven't explicitly opened it via hamburger
    if (!sidebarOpen) {
      sidebar.style.transform = 'translateX(-100%)'
    }
  }
}

let sidebarOpen = false

function openSidebar(): void {
  sidebarOpen = true
  sidebar.style.transform = 'translateX(0)'
  mobileBackdrop.classList.remove('hidden')
}

function closeSidebar(): void {
  sidebarOpen = false
  if (window.innerWidth < 768) {
    sidebar.style.transform = 'translateX(-100%)'
  }
  mobileBackdrop.classList.add('hidden')
}

hamburger.addEventListener('click', () => {
  if (sidebarOpen) {
    closeSidebar()
  } else {
    openSidebar()
  }
})

mobileBackdrop.addEventListener('click', closeSidebar)

window.addEventListener('resize', applyResponsiveSidebar)
// Run once on load
applyResponsiveSidebar()

// ---------------------------------------------------------------------------
// Nav links
// ---------------------------------------------------------------------------

const NAV_ROUTES = [
  { path: '/pets',  label: 'Pets',  icon: '🐾' },
  { path: '/store', label: 'Store', icon: '🏪' },
  { path: '/users', label: 'Users', icon: '👥' },
] as const

const BASE_NAV_CLASS =
  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors w-full text-left'
const ACTIVE_NAV_CLASS = 'bg-white/15 text-white'
const INACTIVE_NAV_CLASS = 'text-white/60 hover:text-white hover:bg-white/10'

// Track current route with a signal so the effect can react
const currentRoute = signal(router.currentPath())

window.addEventListener('hashchange', () => {
  currentRoute.set(location.hash.replace(/^#/, '') || '/pets')
})

// Build nav link elements
const navLinks: Array<{ el: HTMLButtonElement; route: string }> = NAV_ROUTES.map(({ path, label, icon }) => {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = `${BASE_NAV_CLASS} ${INACTIVE_NAV_CLASS}`

  const iconSpan = document.createElement('span')
  iconSpan.textContent = icon
  const labelSpan = document.createElement('span')
  labelSpan.textContent = label

  btn.appendChild(iconSpan)
  btn.appendChild(labelSpan)

  btn.addEventListener('click', () => {
    router.navigate(path)
    closeSidebar()
  })

  nav.appendChild(btn)
  return { el: btn, route: path }
})

// Reactively update active state
effect(() => {
  const path = currentRoute.get()
  navLinks.forEach(({ el, route }) => {
    const isActive = path === route
    el.className = `${BASE_NAV_CLASS} ${isActive ? ACTIVE_NAV_CLASS : INACTIVE_NAV_CLASS}`
  })
})

// ---------------------------------------------------------------------------
// Settings panel
// ---------------------------------------------------------------------------

const settings = createSettingsPanel()
sidebarFooter.appendChild(settings.element)

// ---------------------------------------------------------------------------
// URL badge — reactive
// ---------------------------------------------------------------------------

appState.baseUrl.subscribe(() => {
  urlBadge.textContent = shortUrl(appState.baseUrl.get())
})

// ---------------------------------------------------------------------------
// Router wiring
// ---------------------------------------------------------------------------

router.on('/pets',  { mount: mountPets,  unmount: unmountPets  })
router.on('/store', { mount: mountStore, unmount: unmountStore })
router.on('/users', { mount: mountUsers, unmount: unmountUsers })

// Default route: navigate to /pets if hash is empty or unrecognised
const initialHash = location.hash.replace(/^#/, '')
if (!initialHash || initialHash === '/' || initialHash === '') {
  router.navigate('/pets')
}

router.init(mainContent)

import { appState } from '../state/app'
import { toast } from './toast'

const PRESETS = [
  { label: 'localhost:7070', url: 'http://localhost:7070/api/v3' },
  { label: 'petstore3.swagger.io', url: 'https://petstore3.swagger.io/api/v3' },
]

const INPUT_CLASS =
  'w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40 focus:bg-white/10'

const PRESET_BASE_CLASS =
  'text-left text-sm px-3 py-2 rounded-lg border transition-colors'
const PRESET_ACTIVE_CLASS = 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
const PRESET_INACTIVE_CLASS = 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'

export function createSettingsPanel(): {
  toggle(): void
  open(): void
  close(): void
  element: HTMLElement
} {
  // --- Trigger button ---
  const triggerBtn = document.createElement('button')
  triggerBtn.type = 'button'
  triggerBtn.className = 'text-white/60 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/10'
  triggerBtn.setAttribute('aria-label', 'Open settings')
  triggerBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>
    <path d="M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
  </svg>`

  // --- Backdrop ---
  const backdrop = document.createElement('div')
  backdrop.className = 'fixed inset-0 z-20 bg-black/20 pointer-events-none hidden'

  // --- Drawer ---
  const drawer = document.createElement('div')
  drawer.className =
    'fixed inset-y-0 right-0 z-30 w-72 bg-white/10 backdrop-blur-xl border-l border-white/15 shadow-2xl text-white flex flex-col p-6 gap-6 transition-transform duration-300'
  drawer.style.transform = 'translateX(100%)'

  // Build drawer content
  const currentUrl = appState.baseUrl.get()

  const presetButtonsHtml = PRESETS.map((p) => {
    const isActive = p.url === currentUrl
    const colorClass = isActive ? PRESET_ACTIVE_CLASS : PRESET_INACTIVE_CLASS
    return `<button type="button" data-url="${p.url}" class="preset-btn ${PRESET_BASE_CLASS} ${colorClass}">${p.label}</button>`
  }).join('')

  drawer.innerHTML = `
    <h3 class="text-sm font-semibold text-white/60 uppercase tracking-wider">Settings</h3>

    <div>
      <label class="text-sm text-white/70 mb-2 block">Backend URL</label>
      <div class="flex flex-col gap-2 mb-3">
        ${presetButtonsHtml}
      </div>
      <input type="text" id="custom-url" placeholder="Custom URL..." class="${INPUT_CLASS}" value="${currentUrl}">
    </div>

    <div>
      <label class="text-sm text-white/70 mb-2 block">API Key</label>
      <input type="text" id="api-key-input" placeholder="Enter API key..." class="${INPUT_CLASS}" value="${appState.apiKey.get()}">
    </div>
  `

  document.body.appendChild(backdrop)
  document.body.appendChild(drawer)

  // --- Helpers ---
  function getPresetButtons(): NodeListOf<HTMLButtonElement> {
    return drawer.querySelectorAll<HTMLButtonElement>('.preset-btn')
  }

  function getCustomUrlInput(): HTMLInputElement | null {
    return drawer.querySelector<HTMLInputElement>('#custom-url')
  }

  function updatePresetHighlights(activeUrl: string): void {
    getPresetButtons().forEach((btn) => {
      const url = btn.dataset['url'] ?? ''
      if (url === activeUrl) {
        btn.className = `preset-btn ${PRESET_BASE_CLASS} ${PRESET_ACTIVE_CLASS}`
      } else {
        btn.className = `preset-btn ${PRESET_BASE_CLASS} ${PRESET_INACTIVE_CLASS}`
      }
    })
  }

  // --- Event wiring ---
  getPresetButtons().forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset['url']
      if (!url) return
      appState.baseUrl.set(url)
      const urlInput = getCustomUrlInput()
      if (urlInput) urlInput.value = url
      updatePresetHighlights(url)
      toast.success('Backend URL updated')
    })
  })

  const customUrlInput = getCustomUrlInput()
  if (customUrlInput) {
    const urlInputEl: HTMLInputElement = customUrlInput
    const applyCustomUrl = (): void => {
      const val = urlInputEl.value.trim()
      if (!val) return
      appState.baseUrl.set(val)
      updatePresetHighlights(val)
      toast.success('Backend URL updated')
    }
    urlInputEl.addEventListener('blur', applyCustomUrl)
    urlInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyCustomUrl()
    })
  }

  const apiKeyInput = drawer.querySelector<HTMLInputElement>('#api-key-input')
  if (apiKeyInput) {
    apiKeyInput.addEventListener('input', () => {
      appState.apiKey.set(apiKeyInput.value)
    })
  }

  // Subscribe to baseUrl changes from outside
  appState.baseUrl.subscribe(() => {
    const newUrl = appState.baseUrl.get()
    updatePresetHighlights(newUrl)
    const input = getCustomUrlInput()
    // Only update input if not currently focused to avoid disrupting typing
    if (input && document.activeElement !== input) {
      input.value = newUrl
    }
  })

  // --- Open/close logic ---
  let isOpen = false

  function open(): void {
    isOpen = true
    drawer.style.transform = 'translateX(0)'
    backdrop.classList.remove('hidden')
  }

  function close(): void {
    isOpen = false
    drawer.style.transform = 'translateX(100%)'
    backdrop.classList.add('hidden')
  }

  function toggle(): void {
    if (isOpen) {
      close()
    } else {
      open()
    }
  }

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    toggle()
  })

  document.addEventListener('click', (e) => {
    if (isOpen && !drawer.contains(e.target as Node)) {
      close()
    }
  })

  return { toggle, open, close, element: triggerBtn }
}

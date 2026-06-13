export interface ModalOptions {
  title: string
  body: string
  footer?: string
  onClose?: () => void
  width?: string
}

export function openModal(options: ModalOptions): { close(): void; container: HTMLElement } {
  const { title, body, footer, onClose, width = 'max-w-lg' } = options

  // Overlay
  const overlay = document.createElement('div')
  overlay.className =
    'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4'
  overlay.style.opacity = '0'
  overlay.style.transition = 'opacity 200ms ease'

  // Panel
  const panel = document.createElement('div')
  panel.className = `bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl shadow-2xl text-white w-full ${width} max-h-[90vh] overflow-y-auto`
  panel.style.transform = 'scale(0.95)'
  panel.style.opacity = '0'
  panel.style.transition = 'transform 200ms ease, opacity 200ms ease'

  panel.innerHTML = `
    <div class="p-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold text-white">${title}</h2>
        <button class="close-btn text-white/50 hover:text-white transition-colors text-xl leading-none">&times;</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="mt-6 flex gap-3 justify-end">${footer}</div>` : ''}
    </div>
  `

  overlay.appendChild(panel)
  document.body.appendChild(overlay)

  function doClose(): void {
    overlay.style.opacity = '0'
    panel.style.transform = 'scale(0.95)'
    panel.style.opacity = '0'
    setTimeout(() => {
      overlay.remove()
    }, 200)
    onClose?.()
  }

  // Close button inside panel
  const closeBtn = panel.querySelector<HTMLButtonElement>('.close-btn')
  closeBtn?.addEventListener('click', doClose)

  // Click on overlay (but not on panel) closes
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      doClose()
    }
  })

  // Animate in on next frame
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.opacity = '1'
      panel.style.transform = 'scale(1)'
      panel.style.opacity = '1'
    })
  })

  return {
    close: doClose,
    container: panel,
  }
}

export function closeAllModals(): void {
  const overlays = document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-40')
  overlays.forEach((overlay) => {
    overlay.style.opacity = '0'
    setTimeout(() => overlay.remove(), 200)
  })
}

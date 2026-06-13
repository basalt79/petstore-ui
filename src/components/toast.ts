export type ToastType = 'success' | 'error' | 'info'

let container: HTMLDivElement | null = null

function getContainer(): HTMLDivElement {
  if (container === null) {
    container = document.createElement('div')
    container.className =
      'fixed bottom-4 z-50 flex flex-col gap-2 items-center md:items-end right-0 md:right-4 w-full md:w-auto px-4 md:px-0'
    document.body.appendChild(container)
  }
  return container
}

function show(message: string, type: ToastType): void {
  const c = getContainer()

  const el = document.createElement('div')

  let colorClasses: string
  switch (type) {
    case 'success':
      colorClasses =
        'bg-emerald-500/20 backdrop-blur-md border border-emerald-500/30 text-emerald-300'
      break
    case 'error':
      colorClasses = 'bg-rose-500/20 backdrop-blur-md border border-rose-500/30 text-rose-300'
      break
    case 'info':
      colorClasses = 'bg-white/10 backdrop-blur-md border border-white/15 text-white'
      break
  }

  el.className = `${colorClasses} rounded-xl px-4 py-3 text-sm font-medium shadow-xl min-w-[200px] max-w-xs transition-all duration-300 ease-out`
  el.textContent = message

  // Start hidden (off to the right), animate in
  el.style.transform = 'translateX(110%)'
  el.style.opacity = '0'

  c.appendChild(el)

  // Trigger transition on next frame
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.style.transform = 'translateX(0)'
      el.style.opacity = '1'
    })
  })

  // Auto-remove after 3500ms
  setTimeout(() => {
    el.style.transform = 'translateX(110%)'
    el.style.opacity = '0'
    setTimeout(() => {
      el.remove()
    }, 300)
  }, 3500)
}

export const toast = {
  success(message: string): void {
    show(message, 'success')
  },
  error(message: string): void {
    show(message, 'error')
  },
  info(message: string): void {
    show(message, 'info')
  },
}

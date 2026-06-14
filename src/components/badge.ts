import type { PetStatus } from '../api/pets'
import type { OrderStatus } from '../api/store'

export type BadgeStatus = PetStatus | OrderStatus | string

export function badge(status: BadgeStatus): string {
  const base = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium'

  let colorClasses: string
  switch (status.toLowerCase()) {
    case 'available':
    case 'approved':
      colorClasses = 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
      break
    case 'pending':
    case 'placed':
      colorClasses = 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30'
      break
    case 'sold':
      colorClasses = 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30'
      break
    case 'delivered':
      colorClasses = 'bg-blue-500/20 text-blue-300 ring-1 ring-blue-500/30'
      break
    default:
      colorClasses = 'bg-white/10 text-white/70'
  }

  const label = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
  return `<span class="${base} ${colorClasses}">${label}</span>`
}

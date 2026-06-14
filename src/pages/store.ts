import { getInventory, placeOrder, getOrderById, deleteOrder } from '../api/store'
import type { Order, Inventory } from '../api/store'
import { badge } from '../components/badge'
import { toast } from '../components/toast'
import { openModal, closeAllModals } from '../components/modal'
import { buildTable, buildTableSkeleton, buildCardList } from '../components/table'
import type { Column } from '../components/table'

let abortController: AbortController | null = null
let currentContainer: HTMLElement | null = null

// Track order IDs in sessionStorage — the Petstore API has no list-all endpoint
function getKnownOrderIds(): string[] {
  const stored = sessionStorage.getItem('known_order_ids')
  return stored ? (JSON.parse(stored) as string[]) : []
}
function addKnownOrderId(id: string): void {
  const list = getKnownOrderIds()
  if (!list.includes(id)) sessionStorage.setItem('known_order_ids', JSON.stringify([...list, id]))
}
function removeKnownOrderId(id: string): void {
  sessionStorage.setItem('known_order_ids', JSON.stringify(getKnownOrderIds().filter((x) => x !== id)))
}

// ---------------------------------------------------------------------------
// Columns definition
// ---------------------------------------------------------------------------

const columns: Column<Order & Record<string, unknown>>[] = [
  {
    key: 'id',
    header: 'Order ID',
    render: (order) => `<span class="text-white/50 text-xs font-mono">${order.id}</span>`,
  },
  {
    key: 'petId',
    header: 'Pet ID',
    render: (order) => `<span class="text-white/70">${order.petId}</span>`,
  },
  {
    key: 'quantity',
    header: 'Quantity',
    render: (order) => `<span class="text-white/70">${order.quantity}</span>`,
  },
  {
    key: 'shipDate',
    header: 'Ship Date',
    render: (order) =>
      order.shipDate
        ? `<span class="text-white/70">${new Date(order.shipDate as string).toLocaleDateString()}</span>`
        : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'status',
    header: 'Status',
    render: (order) => badge(order.status ?? 'unknown'),
  },
  {
    key: 'complete',
    header: 'Complete',
    render: (order) =>
      order.complete
        ? `<span class="text-emerald-400 font-bold">✓</span>`
        : `<span class="text-rose-400 font-bold">✗</span>`,
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (order) =>
      `<button class="delete-order-btn text-white/50 hover:text-rose-400 transition-colors p-1" data-id="${order.id}" title="Delete">🗑️</button>`,
  },
]

// ---------------------------------------------------------------------------
// Inventory summary cards
// ---------------------------------------------------------------------------

function inventorySkeletons(): string {
  return Array.from({ length: 4 })
    .map(() => `<div class="animate-pulse bg-white/5 rounded-2xl h-28"></div>`)
    .join('')
}

type InventoryCard = {
  key: string
  label: string
  color: string
}

const INVENTORY_CARDS: InventoryCard[] = [
  { key: 'available', label: 'Available', color: 'text-emerald-400' },
  { key: 'pending',   label: 'Pending',   color: 'text-amber-400'  },
  { key: 'sold',      label: 'Sold',      color: 'text-rose-400'   },
]

function renderInventoryCards(inventory: Inventory): string {
  const total = Object.values(inventory).reduce((sum, n) => sum + n, 0)

  const cards: InventoryCard[] = [
    ...INVENTORY_CARDS,
    { key: '__total__', label: 'Total', color: 'text-emerald-400' },
  ]

  return cards
    .map((card) => {
      const count = card.key === '__total__' ? total : (inventory[card.key] ?? 0)
      return `
        <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5">
          <div class="text-white/50 text-xs font-medium uppercase tracking-wider mb-2">${card.label}</div>
          <div class="text-3xl font-bold text-white">${count}</div>
          <div class="mt-2 text-xs ${card.color}">${card.label.toLowerCase()} inventory</div>
        </div>
      `
    })
    .join('')
}

async function loadInventory(inventoryEl: HTMLElement): Promise<void> {
  inventoryEl.innerHTML = inventorySkeletons()

  const { data, error } = await getInventory()

  if (error !== null) {
    toast.error(error)
    inventoryEl.innerHTML = `<div class="col-span-4 px-4 py-8 text-center text-white/40">Failed to load inventory.</div>`
    return
  }

  inventoryEl.innerHTML = renderInventoryCards(data ?? {})
}

// ---------------------------------------------------------------------------
// Orders list
// ---------------------------------------------------------------------------

async function loadOrders(listEl: HTMLElement): Promise<void> {
  listEl.innerHTML = buildTableSkeleton(7, 5)

  const ids = getKnownOrderIds()
  const results = await Promise.all(ids.map((id) => getOrderById(id)))
  const orders = results.filter((r) => r.data !== null).map((r) => r.data!)

  const isMobile = window.innerWidth < 768
  const rows = orders as (Order & Record<string, unknown>)[]

  listEl.innerHTML = isMobile
    ? buildCardList(columns, rows, { emptyMessage: 'No orders found' })
    : buildTable(columns, rows, { emptyMessage: 'No orders found' })
}

// ---------------------------------------------------------------------------
// Event delegation
// ---------------------------------------------------------------------------

function handleListClick(listEl: HTMLElement, e: MouseEvent): void {
  const target = e.target as HTMLElement
  const deleteBtn = target.closest('.delete-order-btn') as HTMLElement | null

  if (deleteBtn) {
    const id = deleteBtn.dataset["id"] ?? ""
    openDeleteModal(id, listEl)
  }
}

// ---------------------------------------------------------------------------
// Modal helpers
// ---------------------------------------------------------------------------

const INPUT_CLS =
  'w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40'

function orderFormHtml(): string {
  return `
    <form id="order-form" class="flex flex-col gap-4">
      <div>
        <label class="text-sm text-white/70 block mb-1">Pet ID *</label>
        <input type="number" name="petId" required min="1" class="${INPUT_CLS}">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Quantity *</label>
        <input type="number" name="quantity" required min="1" value="1" class="${INPUT_CLS}">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Status</label>
        <select name="status" class="${INPUT_CLS} bg-[#0d1a0f]">
          <option value="placed">Placed</option>
          <option value="approved">Approved</option>
          <option value="delivered">Delivered</option>
        </select>
      </div>
    </form>
  `
}

function modalFooter(confirmLabel: string, confirmClass: string): string {
  return `
    <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
    <button id="confirm-btn" class="px-4 py-2 rounded-lg ${confirmClass} text-white text-sm font-medium transition-colors">${confirmLabel}</button>
  `
}

function openAddModal(listEl: HTMLElement, inventoryEl: HTMLElement): void {
  const modal = openModal({
    title: 'Add Order',
    body: orderFormHtml(),
    footer: modalFooter('Save', 'bg-emerald-600 hover:bg-emerald-500'),
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#confirm-btn')?.addEventListener('click', async () => {
    const form = panel.querySelector<HTMLFormElement>('#order-form')
    if (!form || !form.reportValidity()) return

    const data = new FormData(form)
    const petId = String(data.get('petId') ?? '')
    const quantity = Number(data.get('quantity'))
    const status = (data.get('status') as string) as Order['status']

    const { data: newOrder, error } = await placeOrder({ petId, quantity, status })
    if (error !== null) {
      toast.error(error)
      return
    }
    if (newOrder?.id) addKnownOrderId(String(newOrder.id))
    modal.close()
    toast.success('Order placed successfully')
    void loadOrders(listEl)
    void loadInventory(inventoryEl)
  })
}

function openDeleteModal(id: string, listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Delete Order',
    body: `<p class="text-white/70">Delete order <strong class="text-white">#${id}</strong>? This cannot be undone.</p>`,
    footer: modalFooter('Delete', 'bg-rose-500 hover:bg-rose-400'),
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#confirm-btn')?.addEventListener('click', async () => {
    const { error } = await deleteOrder(id)
    if (error !== null) {
      toast.error(error)
      return
    }
    removeKnownOrderId(id)
    modal.close()
    toast.success(`Order #${id} deleted`)
    void loadOrders(listEl)
  })
}

// ---------------------------------------------------------------------------
// mount / unmount
// ---------------------------------------------------------------------------

export function mount(container: HTMLElement): void {
  abortController = new AbortController()
  currentContainer = container

  container.innerHTML = `
    <div class="max-w-7xl mx-auto animate-fade-in">
      <h2 class="text-xl font-semibold text-white mb-6">Store</h2>

      <!-- Inventory Summary -->
      <div id="inventory-cards" class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        ${inventorySkeletons()}
      </div>

      <!-- Orders section -->
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-semibold text-white">Orders</h3>
        <button id="add-order-btn" class="bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors flex items-center gap-2">
          <span>+</span><span>Add Order</span>
        </button>
      </div>

      <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl overflow-hidden">
        <div id="order-list"></div>
      </div>
    </div>
  `

  const inventoryEl = container.querySelector<HTMLElement>('#inventory-cards')!
  const listEl = container.querySelector<HTMLElement>('#order-list')!

  // Event delegation for order action buttons
  listEl.addEventListener('click', (e) => handleListClick(listEl, e))

  // Add order button
  container.querySelector('#add-order-btn')?.addEventListener('click', () => {
    openAddModal(listEl, inventoryEl)
  })

  // Initial loads
  void loadInventory(inventoryEl)
  void loadOrders(listEl)
}

export function unmount(): void {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  closeAllModals()
  if (currentContainer) {
    currentContainer.innerHTML = ''
    currentContainer = null
  }
}

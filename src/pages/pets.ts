import type { Pet, PetStatus } from '../api/pets'
import { addPet, deletePet, getPetById, getPetsByStatus, updatePet, uploadPetImage } from '../api/pets'
import { badge } from '../components/badge'
import { closeAllModals, openModal } from '../components/modal'
import type { Column } from '../components/table'
import { buildCardList, buildTable, buildTableSkeleton } from '../components/table'
import { toast } from '../components/toast'

let abortController: AbortController | null = null
let currentContainer: HTMLElement | null = null
let currentFilter: 'available' | 'pending' | 'sold' | 'all' = 'all'

// ---------------------------------------------------------------------------
// Columns definition
// ---------------------------------------------------------------------------

const columns: Column<Pet>[] = [
  {
    key: 'id',
    header: 'ID',
    render: (pet) => `<span class="text-white/50 text-xs font-mono">${pet.id}</span>`,
  },
  {
    key: 'name',
    header: 'Name',
    render: (pet) => {
      const thumb = pet.photoBase64
        ? `<img src="data:image/jpeg;base64,${pet.photoBase64}" data-id="${pet.id}" class="pet-photo-thumb w-8 h-8 rounded object-cover flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-emerald-400 transition-all" alt="${escHtml(pet.name)}">`
        : `<span class="w-8 h-8 rounded bg-white/10 flex-shrink-0 inline-flex items-center justify-center text-white/20 text-xs">🐾</span>`
      return `<div class="flex items-center gap-2">${thumb}<span class="font-medium text-white">${escHtml(pet.name)}</span></div>`
    },
  },
  {
    key: 'category',
    header: 'Category',
    render: (pet) =>
      pet.category ? `<span class="text-white/70">${pet.category.name}</span>` : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'tags',
    header: 'Tags',
    render: (pet) => {
      const tags = pet.tags ?? []
      if (tags.length === 0) return `<span class="text-white/30">—</span>`
      return tags
        .map((tag) => `<span class="text-xs bg-white/10 rounded px-1.5 py-0.5 mr-1">${tag.name}</span>`)
        .join('')
    },
  },
  {
    key: 'status',
    header: 'Status',
    render: (pet) => badge(pet.status ?? 'unknown'),
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (pet) =>
      `<div class="flex items-center gap-1">` +
      `<button class="edit-btn text-white/50 hover:text-white transition-colors p-1" data-id="${pet.id}" title="Edit">✏️</button>` +
      `<button class="delete-btn text-white/50 hover:text-rose-400 transition-colors p-1" data-id="${pet.id}" title="Delete">🗑️</button>` +
      `<button class="upload-btn text-white/50 hover:text-emerald-400 transition-colors p-1" data-id="${pet.id}" title="Upload Image">📷</button>` +
      `</div>`,
  },
]

// ---------------------------------------------------------------------------
// Form HTML
// ---------------------------------------------------------------------------

function petFormHtml(pet?: Pet): string {
  const name = pet?.name ?? ''
  const category = pet?.category?.name ?? ''
  const tags = (pet?.tags ?? []).map((t) => t.name).join(', ')
  const status = (pet?.status ?? 'available').toLowerCase()

  return `
    <form id="pet-form" class="flex flex-col gap-4">
      <div>
        <label class="text-sm text-white/70 block mb-1">Name *</label>
        <input type="text" name="name" required value="${escHtml(name)}" class="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Category</label>
        <input type="text" name="category" placeholder="e.g. Dogs" value="${escHtml(category)}" class="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Tags (comma-separated)</label>
        <input type="text" name="tags" placeholder="e.g. fluffy, cute" value="${escHtml(tags)}" class="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Status</label>
        <select name="status" class="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500/40 bg-[#0d1a0f]">
          <option value="available"${status === 'available' ? ' selected' : ''}>Available</option>
          <option value="pending"${status === 'pending' ? ' selected' : ''}>Pending</option>
          <option value="sold"${status === 'sold' ? ' selected' : ''}>Sold</option>
        </select>
      </div>
    </form>
  `
}

function petFormFooter(): string {
  return `
    <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
    <button id="save-btn" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors">Save</button>
  `
}

function escHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// ---------------------------------------------------------------------------
// Parse form data
// ---------------------------------------------------------------------------

function parseForm(form: HTMLFormElement): Omit<Pet, 'id'> {
  const data = new FormData(form)
  const name = (data.get('name') as string).trim()
  const categoryStr = (data.get('category') as string).trim()
  const tagsStr = (data.get('tags') as string).trim()
  const statusVal = (data.get('status') as string).trim() as PetStatus

  const category = categoryStr ? { id: '0', name: categoryStr } : undefined
  const tags = tagsStr
    ? tagsStr
        .split(',')
        .map((t) => ({ id: '0', name: t.trim() }))
        .filter((t) => t.name.length > 0)
    : []

  return { name, category, tags, status: statusVal }
}

// ---------------------------------------------------------------------------
// Load pets into the list element
// ---------------------------------------------------------------------------

// Track currently loaded pets for delete-name lookup
let loadedPets: Pet[] = []

async function loadPets(listEl: HTMLElement, status: 'available' | 'pending' | 'sold' | 'all'): Promise<void> {
  listEl.innerHTML = buildTableSkeleton(6, 5)

  const { data, error } = await getPetsByStatus(status)

  if (error !== null) {
    toast.error(error)
    listEl.innerHTML = `<div class="px-4 py-12 text-center text-white/40">Failed to load pets.</div>`
    return
  }

  loadedPets = data ?? []
  const isMobile = window.innerWidth < 768

  // buildTable/buildCardList require T extends Record<string, unknown>
  // Cast Pet[] to the required shape
  const rows = loadedPets as unknown as (Pet & Record<string, unknown>)[]
  const cols = columns as Column<Pet & Record<string, unknown>>[]

  listEl.innerHTML = isMobile
    ? buildCardList(cols, rows, { emptyMessage: 'No pets found' })
    : buildTable(cols, rows, { emptyMessage: 'No pets found' })
}

// Action delegation handler — attached once on the listEl element
function handleListClick(listEl: HTMLElement, e: MouseEvent): void {
  const target = e.target as HTMLElement
  const photoThumb = target.closest('.pet-photo-thumb') as HTMLElement | null
  const editBtn = target.closest('.edit-btn') as HTMLElement | null
  const deleteBtn = target.closest('.delete-btn') as HTMLElement | null
  const uploadBtn = target.closest('.upload-btn') as HTMLElement | null

  if (photoThumb) {
    const id = photoThumb.dataset.id ?? ''
    const pet = loadedPets.find((p) => p.id === id)
    if (pet?.photoBase64) openPhotoModal(pet)
  } else if (editBtn) {
    openEditModal(editBtn.dataset.id ?? '', listEl)
  } else if (deleteBtn) {
    const id = deleteBtn.dataset.id ?? ''
    const pet = loadedPets.find((p) => p.id === id)
    openDeleteModal(id, pet?.name ?? String(id), listEl)
  } else if (uploadBtn) {
    openUploadModal(uploadBtn.dataset.id ?? '', listEl)
  }
}

function openPhotoModal(pet: Pet): void {
  openModal({
    title: escHtml(pet.name),
    width: 'max-w-2xl',
    body: `
      <div class="flex items-center justify-center">
        <img
          src="data:image/jpeg;base64,${pet.photoBase64}"
          alt="${escHtml(pet.name)}"
          class="max-w-full max-h-[70vh] rounded-xl object-contain"
        >
      </div>
    `,
  })
}

// ---------------------------------------------------------------------------
// Modal helpers
// ---------------------------------------------------------------------------

function openAddModal(listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Add Pet',
    body: petFormHtml(),
    footer: petFormFooter(),
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#save-btn')?.addEventListener('click', async () => {
    const form = panel.querySelector<HTMLFormElement>('#pet-form')
    if (!form?.reportValidity()) return
    const petData = parseForm(form)
    const { error } = await addPet(petData)
    if (error !== null) {
      toast.error(error)
      return
    }
    modal.close()
    toast.success('Pet added successfully')
    void loadPets(listEl, currentFilter)
  })
}

function openEditModal(id: string, listEl: HTMLElement): void {
  // Open modal immediately with a loading state, then fill once data arrives
  const modal = openModal({
    title: 'Edit Pet',
    body: `<div class="text-white/50 py-4 text-center">Loading…</div>`,
    footer: petFormFooter(),
  })

  const panel = modal.container

  // Cancel available before and after fetch
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())

  getPetById(id).then(({ data, error }) => {
    if (error !== null) {
      toast.error(error)
      modal.close()
      return
    }
    const pet = data!
    const bodyEl = panel.querySelector<HTMLElement>('.modal-body')
    if (bodyEl) bodyEl.innerHTML = petFormHtml(pet)

    panel.querySelector('#save-btn')?.addEventListener('click', async () => {
      const form = panel.querySelector<HTMLFormElement>('#pet-form')
      if (!form?.reportValidity()) return
      const petData = parseForm(form)
      const { error: saveError } = await updatePet({ id, ...petData, photoBase64: pet.photoBase64 })
      if (saveError !== null) {
        toast.error(saveError)
        return
      }
      modal.close()
      toast.success('Pet updated successfully')
      void loadPets(listEl, currentFilter)
    })
  })
}

function openDeleteModal(id: string, name: string, listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Delete Pet',
    body: `<p class="text-white/70">Delete pet '<strong class="text-white">${escHtml(name)}</strong>'? This cannot be undone.</p>`,
    footer: `
      <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
      <button id="delete-btn" class="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-medium transition-colors">Delete</button>
    `,
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#delete-btn')?.addEventListener('click', async () => {
    const { error } = await deletePet(id)
    if (error !== null) {
      toast.error(error)
      return
    }
    modal.close()
    toast.success('Pet deleted')
    void loadPets(listEl, currentFilter)
  })
}

function openUploadModal(id: string, listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Upload Image',
    body: `
      <div class="flex flex-col gap-3">
        <label class="text-sm text-white/70">Select an image file</label>
        <input id="image-file" type="file" accept="image/*" class="text-sm text-white/70 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:bg-emerald-500/20 file:text-emerald-300 hover:file:bg-emerald-500/30 file:cursor-pointer cursor-pointer">
      </div>
    `,
    footer: `
      <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
      <button id="upload-btn" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors">Upload</button>
    `,
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#upload-btn')?.addEventListener('click', async () => {
    const fileInput = panel.querySelector<HTMLInputElement>('#image-file')
    const file = fileInput?.files?.[0]
    if (!file) {
      toast.error('Please select a file first')
      return
    }
    const { error } = await uploadPetImage(id, file)
    if (error !== null) {
      toast.error(error)
      return
    }
    modal.close()
    toast.success('Image uploaded successfully')
    void loadPets(listEl, currentFilter)
  })
}

// ---------------------------------------------------------------------------
// Filter tabs
// ---------------------------------------------------------------------------

type FilterTab = { label: string; value: PetStatus | 'all' }

const TABS: FilterTab[] = [
  { label: 'All', value: 'all' },
  { label: 'Available', value: 'available' },
  { label: 'Pending', value: 'pending' },
  { label: 'Sold', value: 'sold' },
]

function renderTabs(activeValue: PetStatus | 'all'): string {
  return TABS.map((tab) => {
    const isActive = tab.value === activeValue
    const activeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    const inactiveClass = 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
    return `<button class="tab-btn px-4 py-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${isActive ? activeClass : inactiveClass}" data-filter="${tab.value}">${tab.label}</button>`
  }).join('')
}

// ---------------------------------------------------------------------------
// mount / unmount
// ---------------------------------------------------------------------------

export function mount(container: HTMLElement): void {
  abortController = new AbortController()
  currentContainer = container
  currentFilter = 'all'

  container.innerHTML = `
    <div class="max-w-7xl mx-auto animate-fade-in">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-semibold text-white">Pets</h2>
        <button id="add-pet-btn" class="bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors flex items-center gap-2">
          <span>+</span><span>Add Pet</span>
        </button>
      </div>
      <div class="flex gap-2 mb-6" id="filter-tabs">${renderTabs('all')}</div>
      <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl overflow-hidden">
        <div id="pet-list"></div>
      </div>
    </div>
  `

  const listEl = container.querySelector<HTMLElement>('#pet-list')!
  const filterTabsEl = container.querySelector<HTMLElement>('#filter-tabs')!

  // Single delegated listener for action buttons — attached once
  listEl.addEventListener('click', (e) => handleListClick(listEl, e))

  // Filter tab clicks
  filterTabsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('.tab-btn') as HTMLElement | null
    if (!btn) return
    const filter = btn.dataset.filter as 'available' | 'pending' | 'sold' | 'all'
    if (filter === currentFilter) return
    currentFilter = filter
    filterTabsEl.innerHTML = renderTabs(currentFilter)
    void loadPets(listEl, currentFilter)
  })

  // Add pet button
  container.querySelector('#add-pet-btn')?.addEventListener('click', () => {
    openAddModal(listEl)
  })

  // Initial load
  void loadPets(listEl, currentFilter)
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

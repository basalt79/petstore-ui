import { createUser, getUserByName, updateUser, deleteUser, login, logout } from '../api/users'
import type { User } from '../api/users'
import { toast } from '../components/toast'
import { openModal, closeAllModals } from '../components/modal'
import { buildTable, buildTableSkeleton, buildCardList } from '../components/table'
import type { Column } from '../components/table'

let abortController: AbortController | null = null
let currentContainer: HTMLElement | null = null

// ---------------------------------------------------------------------------
// Known-usernames helpers (sessionStorage)
// ---------------------------------------------------------------------------

function getKnownUsernames(): string[] {
  const stored = sessionStorage.getItem('known_usernames')
  if (stored) return JSON.parse(stored) as string[]
  return ['user1', 'user2', 'user3', 'johndoe', 'admin']
}

function addKnownUsername(username: string): void {
  const list = getKnownUsernames()
  if (!list.includes(username)) {
    sessionStorage.setItem('known_usernames', JSON.stringify([...list, username]))
  }
}

function removeKnownUsername(username: string): void {
  const list = getKnownUsernames().filter((u) => u !== username)
  sessionStorage.setItem('known_usernames', JSON.stringify(list))
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

const INPUT_CLS =
  'w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/40'

// ---------------------------------------------------------------------------
// Status badge for users (numeric userStatus)
// ---------------------------------------------------------------------------

function userStatusBadge(userStatus: number | undefined): string {
  if (userStatus === 1) {
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30">Active</span>'
  }
  return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 text-white/40">Inactive</span>'
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

type UserRow = User & Record<string, unknown>

const columns: Column<UserRow>[] = [
  {
    key: 'username',
    header: 'Username',
    render: (u) => `<span class="font-medium text-white">${escHtml(u.username)}</span>`,
  },
  {
    key: 'firstName',
    header: 'First Name',
    render: (u) =>
      u.firstName
        ? `<span class="text-white/70">${escHtml(u.firstName as string)}</span>`
        : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'lastName',
    header: 'Last Name',
    render: (u) =>
      u.lastName
        ? `<span class="text-white/70">${escHtml(u.lastName as string)}</span>`
        : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'email',
    header: 'Email',
    render: (u) =>
      u.email
        ? `<span class="text-white/70">${escHtml(u.email as string)}</span>`
        : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'phone',
    header: 'Phone',
    render: (u) =>
      u.phone
        ? `<span class="text-white/70">${escHtml(u.phone as string)}</span>`
        : `<span class="text-white/30">—</span>`,
  },
  {
    key: 'userStatus',
    header: 'Status',
    render: (u) => userStatusBadge(u.userStatus as number | undefined),
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (u) =>
      `<div class="flex items-center gap-1">` +
      `<button class="edit-user-btn text-white/50 hover:text-white transition-colors p-1" data-username="${escHtml(u.username)}" title="Edit">✏️</button>` +
      `<button class="delete-user-btn text-white/50 hover:text-rose-400 transition-colors p-1" data-username="${escHtml(u.username)}" title="Delete">🗑️</button>` +
      `</div>`,
  },
]

// ---------------------------------------------------------------------------
// Form HTML
// ---------------------------------------------------------------------------

function userFormHtml(user?: User): string {
  const username = user?.username ?? ''
  const firstName = user?.firstName ?? ''
  const lastName = user?.lastName ?? ''
  const email = user?.email ?? ''
  const phone = user?.phone ?? ''

  return `
    <form id="user-form" class="flex flex-col gap-4">
      <div>
        <label class="text-sm text-white/70 block mb-1">Username *</label>
        <input type="text" name="username" required value="${escHtml(username)}" class="${INPUT_CLS}" placeholder="username">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">First Name</label>
        <input type="text" name="firstName" value="${escHtml(firstName)}" class="${INPUT_CLS}" placeholder="First name">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Last Name</label>
        <input type="text" name="lastName" value="${escHtml(lastName)}" class="${INPUT_CLS}" placeholder="Last name">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Email</label>
        <input type="email" name="email" value="${escHtml(email)}" class="${INPUT_CLS}" placeholder="user@example.com">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Phone</label>
        <input type="tel" name="phone" value="${escHtml(phone)}" class="${INPUT_CLS}" placeholder="+1 555 000 0000">
      </div>
      <div>
        <label class="text-sm text-white/70 block mb-1">Password</label>
        <input type="password" name="password" class="${INPUT_CLS}" placeholder="Leave blank to keep existing">
      </div>
    </form>
  `
}

function formFooter(confirmLabel: string, confirmCls: string): string {
  return `
    <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
    <button id="save-btn" class="px-4 py-2 rounded-lg ${confirmCls} text-white text-sm font-medium transition-colors">${confirmLabel}</button>
  `
}

// ---------------------------------------------------------------------------
// Load users
// ---------------------------------------------------------------------------

let loadedUsers: User[] = []

async function loadUsers(listEl: HTMLElement): Promise<void> {
  listEl.innerHTML = buildTableSkeleton(7, 5)

  const usernames = getKnownUsernames()
  const results = await Promise.all(usernames.map((u) => getUserByName(u)))

  const users: User[] = []
  for (const { data } of results) {
    if (data !== null) {
      users.push(data)
    }
  }

  loadedUsers = users

  const isMobile = window.innerWidth < 768
  const rows = loadedUsers as UserRow[]

  listEl.innerHTML = isMobile
    ? buildCardList(columns, rows, { emptyMessage: 'No users found' })
    : buildTable(columns, rows, { emptyMessage: 'No users found' })
}

// ---------------------------------------------------------------------------
// Event delegation
// ---------------------------------------------------------------------------

function handleListClick(listEl: HTMLElement, e: MouseEvent): void {
  const target = e.target as HTMLElement
  const editBtn = target.closest('.edit-user-btn') as HTMLElement | null
  const deleteBtn = target.closest('.delete-user-btn') as HTMLElement | null

  if (editBtn) {
    const username = editBtn.dataset['username'] ?? ''
    openEditModal(username, listEl)
  } else if (deleteBtn) {
    const username = deleteBtn.dataset['username'] ?? ''
    openDeleteModal(username, listEl)
  }
}

// ---------------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------------

function openAddModal(listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Add User',
    body: userFormHtml(),
    footer: formFooter('Save', 'bg-emerald-600 hover:bg-emerald-500'),
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#save-btn')?.addEventListener('click', async () => {
    const form = panel.querySelector<HTMLFormElement>('#user-form')
    if (!form || !form.reportValidity()) return

    const data = new FormData(form)
    const username = (data.get('username') as string).trim()
    const firstName = (data.get('firstName') as string).trim()
    const lastName = (data.get('lastName') as string).trim()
    const email = (data.get('email') as string).trim()
    const phone = (data.get('phone') as string).trim()
    const password = (data.get('password') as string).trim()

    const newUser: User = {
      username,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      email: email || undefined,
      phone: phone || undefined,
      password: password || undefined,
      userStatus: 1,
    }

    const { error } = await createUser(newUser)
    if (error !== null) {
      toast.error(error)
      return
    }

    addKnownUsername(username)
    modal.close()
    toast.success('User created successfully')
    void loadUsers(listEl)
  })
}

function openEditModal(username: string, listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Edit User',
    body: `<div class="text-white/50 py-4 text-center">Loading…</div>`,
    footer: formFooter('Save', 'bg-emerald-600 hover:bg-emerald-500'),
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())

  getUserByName(username).then(({ data, error }) => {
    if (error !== null) {
      toast.error(error)
      modal.close()
      return
    }

    const user = data!
    const originalUsername = user.username
    const bodyEl = panel.querySelector<HTMLElement>('.modal-body')
    if (bodyEl) bodyEl.innerHTML = userFormHtml(user)

    panel.querySelector('#save-btn')?.addEventListener('click', async () => {
      const form = panel.querySelector<HTMLFormElement>('#user-form')
      if (!form || !form.reportValidity()) return

      const formData = new FormData(form)
      const newUsername = (formData.get('username') as string).trim()
      const firstName = (formData.get('firstName') as string).trim()
      const lastName = (formData.get('lastName') as string).trim()
      const email = (formData.get('email') as string).trim()
      const phone = (formData.get('phone') as string).trim()
      const password = (formData.get('password') as string).trim()

      const updatedUser: User = {
        username: newUsername,
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        email: email || undefined,
        phone: phone || undefined,
        password: password || undefined,
        userStatus: user.userStatus ?? 1,
      }

      const { error: saveError } = await updateUser(originalUsername, updatedUser)
      if (saveError !== null) {
        toast.error(saveError)
        return
      }

      if (newUsername !== originalUsername) {
        removeKnownUsername(originalUsername)
        addKnownUsername(newUsername)
      }

      modal.close()
      toast.success('User updated successfully')
      void loadUsers(listEl)
    })
  })
}

function openDeleteModal(username: string, listEl: HTMLElement): void {
  const modal = openModal({
    title: 'Delete User',
    body: `<p class="text-white/70">Delete user '<strong class="text-white">${escHtml(username)}</strong>'? This cannot be undone.</p>`,
    footer: `
      <button id="cancel-btn" class="px-4 py-2 rounded-lg border border-white/10 text-white/70 hover:text-white text-sm transition-colors">Cancel</button>
      <button id="delete-btn" class="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-medium transition-colors">Delete</button>
    `,
  })

  const panel = modal.container
  panel.querySelector('#cancel-btn')?.addEventListener('click', () => modal.close())
  panel.querySelector('#delete-btn')?.addEventListener('click', async () => {
    const { error } = await deleteUser(username)
    if (error !== null) {
      toast.error(error)
      return
    }
    removeKnownUsername(username)
    modal.close()
    toast.success('User deleted')
    void loadUsers(listEl)
  })
}

// ---------------------------------------------------------------------------
// Login/Logout section HTML
// ---------------------------------------------------------------------------

function loginSectionHtml(): string {
  return `
    <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 mt-6">
      <h3 class="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Session</h3>
      <div class="flex flex-wrap gap-3 items-end">
        <div class="flex flex-col gap-1">
          <label class="text-xs text-white/50">Username</label>
          <input type="text" id="login-username" class="${INPUT_CLS}" placeholder="username" style="width:180px">
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs text-white/50">Password</label>
          <input type="password" id="login-password" class="${INPUT_CLS}" placeholder="password" style="width:180px">
        </div>
        <button id="login-btn" class="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">Login</button>
        <button id="logout-btn" class="bg-white/10 hover:bg-white/15 text-white/70 hover:text-white text-sm px-4 py-2 rounded-lg border border-white/10 transition-colors">Logout</button>
        <div id="session-token" class="text-xs text-emerald-400 font-mono max-w-xs truncate"></div>
      </div>
    </div>
  `
}

function bindLoginSection(container: HTMLElement): void {
  const loginBtn = container.querySelector<HTMLButtonElement>('#login-btn')
  const logoutBtn = container.querySelector<HTMLButtonElement>('#logout-btn')
  const tokenEl = container.querySelector<HTMLElement>('#session-token')

  loginBtn?.addEventListener('click', async () => {
    const usernameInput = container.querySelector<HTMLInputElement>('#login-username')
    const passwordInput = container.querySelector<HTMLInputElement>('#login-password')
    const username = (usernameInput?.value ?? '').trim()
    const password = (passwordInput?.value ?? '').trim()

    if (!username || !password) {
      toast.error('Please enter username and password')
      return
    }

    const { data, error } = await login(username, password)
    if (error !== null) {
      toast.error(error)
      return
    }

    if (tokenEl) tokenEl.textContent = data ?? ''
    toast.success('Logged in successfully')
  })

  logoutBtn?.addEventListener('click', async () => {
    await logout()
    if (tokenEl) tokenEl.textContent = ''
    toast.info('Logged out')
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
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-semibold text-white">Users</h2>
        <button id="add-user-btn" class="bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors flex items-center gap-2">
          <span>+</span><span>Add User</span>
        </button>
      </div>

      <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl overflow-hidden">
        <div id="user-list"></div>
      </div>

      ${loginSectionHtml()}
    </div>
  `

  const listEl = container.querySelector<HTMLElement>('#user-list')!

  // Event delegation for action buttons
  listEl.addEventListener('click', (e) => handleListClick(listEl, e))

  // Add user button
  container.querySelector('#add-user-btn')?.addEventListener('click', () => {
    openAddModal(listEl)
  })

  // Login/Logout bindings
  bindLoginSection(container)

  // Initial load
  void loadUsers(listEl)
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

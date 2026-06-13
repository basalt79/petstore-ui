import { signal } from '../lib/signal'

const DEFAULT_BASE_URL = 'http://localhost:7070/api/v3'
const DEFAULT_API_KEY = ''

export const appState = {
  baseUrl: signal<string>(localStorage.getItem('petstore_base_url') ?? DEFAULT_BASE_URL),
  apiKey: signal<string>(localStorage.getItem('petstore_api_key') ?? DEFAULT_API_KEY),
}

// Persist changes to localStorage
appState.baseUrl.subscribe(() => {
  localStorage.setItem('petstore_base_url', appState.baseUrl.get())
})
appState.apiKey.subscribe(() => {
  localStorage.setItem('petstore_api_key', appState.apiKey.get())
})

import { get, post, put, del, postForm } from '../lib/api'
import type { ApiResult } from '../lib/api'

// Backend returns uppercase (AVAILABLE/PENDING/SOLD); we accept both cases.
// badge() and filter tabs normalise to lowercase internally.
export type PetStatus = 'available' | 'pending' | 'sold' | 'AVAILABLE' | 'PENDING' | 'SOLD'
export type Category = { id: string; name: string }
export type Tag = { id: string; name: string }
export type Pet = {
  id: string
  name: string
  category?: Category
  photoBase64?: string
  tags?: Tag[]
  status?: PetStatus
}

export async function getPetsByStatus(status: 'available' | 'pending' | 'sold' | 'all'): Promise<ApiResult<Pet[]>> {
  if (status !== 'all') {
    return get<Pet[]>(`/pet/findByStatus?status=${status}`)
  }

  const [a, p, s] = await Promise.all([
    get<Pet[]>('/pet/findByStatus?status=available'),
    get<Pet[]>('/pet/findByStatus?status=pending'),
    get<Pet[]>('/pet/findByStatus?status=sold'),
  ])

  if (a.error !== null) return a
  if (p.error !== null) return p
  if (s.error !== null) return s

  return { data: [...(a.data ?? []), ...(p.data ?? []), ...(s.data ?? [])], error: null }
}

export function getPetById(id: string): Promise<ApiResult<Pet>> {
  return get<Pet>(`/pet/${id}`)
}

export function addPet(pet: Omit<Pet, 'id'>): Promise<ApiResult<Pet>> {
  return post<Pet>('/pet', pet)
}

export function updatePet(pet: Pet): Promise<ApiResult<Pet>> {
  return put<Pet>('/pet', pet)
}

export function deletePet(id: string): Promise<ApiResult<never>> {
  return del(`/pet/${id}`)
}

export function uploadPetImage(id: string, file: File): Promise<ApiResult<unknown>> {
  const formData = new FormData()
  formData.append('file', file)
  return postForm<unknown>(`/pet/${id}/uploadImage`, formData)
}

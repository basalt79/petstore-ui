import { get, post, put, del, postForm } from '../lib/api'
import type { ApiResult } from '../lib/api'

export type PetStatus = 'available' | 'pending' | 'sold'
export type Category = { id: number; name: string }
export type Tag = { id: number; name: string }
export type Pet = {
  id: number
  name: string
  category?: Category
  photoUrls: string[]
  tags?: Tag[]
  status?: PetStatus
}

export async function getPetsByStatus(status: PetStatus | 'all'): Promise<ApiResult<Pet[]>> {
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

export function getPetById(id: number): Promise<ApiResult<Pet>> {
  return get<Pet>(`/pet/${id}`)
}

export function addPet(pet: Omit<Pet, 'id'>): Promise<ApiResult<Pet>> {
  return post<Pet>('/pet', pet)
}

export function updatePet(pet: Pet): Promise<ApiResult<Pet>> {
  return put<Pet>('/pet', pet)
}

export function deletePet(id: number): Promise<ApiResult<never>> {
  return del(`/pet/${id}`)
}

export function uploadPetImage(id: number, file: File): Promise<ApiResult<unknown>> {
  const formData = new FormData()
  formData.append('file', file)
  return postForm<unknown>(`/pet/${id}/uploadImage`, formData)
}

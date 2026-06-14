import { get, post, put, del, getText, getEmpty } from '../lib/api'
import type { ApiResult } from '../lib/api'

export type User = {
  id?: string
  username: string
  firstName?: string
  lastName?: string
  email?: string
  password?: string
  phone?: string
  userStatus?: number
}

export function createUser(user: User): Promise<ApiResult<User>> {
  return post<User>('/user', user)
}

export function createUsersWithList(users: User[]): Promise<ApiResult<User[]>> {
  return post<User[]>('/user/createWithList', users)
}

export function getUserByName(username: string): Promise<ApiResult<User>> {
  return get<User>(`/user/${username}`)
}

export function updateUser(username: string, user: User): Promise<ApiResult<User>> {
  return put<User>(`/user/${username}`, user)
}

export function deleteUser(username: string): Promise<ApiResult<never>> {
  return del(`/user/${username}`)
}

export function login(username: string, password: string): Promise<ApiResult<string>> {
  return getText(`/user/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`)
}

export function logout(): Promise<ApiResult<never>> {
  return getEmpty('/user/logout')
}

import { get, post, del } from '../lib/api'
import type { ApiResult } from '../lib/api'

export type OrderStatus = 'placed' | 'approved' | 'delivered'
export type Order = {
  id: number
  petId: number
  quantity: number
  shipDate?: string
  status?: OrderStatus
  complete?: boolean
}
export type Inventory = Record<string, number>

export function getInventory(): Promise<ApiResult<Inventory>> {
  return get<Inventory>('/store/inventory')
}

export function placeOrder(order: Omit<Order, 'id'>): Promise<ApiResult<Order>> {
  return post<Order>('/store/order', order)
}

export function getOrderById(id: number): Promise<ApiResult<Order>> {
  return get<Order>(`/store/order/${id}`)
}

export function deleteOrder(id: number): Promise<ApiResult<never>> {
  return del(`/store/order/${id}`)
}

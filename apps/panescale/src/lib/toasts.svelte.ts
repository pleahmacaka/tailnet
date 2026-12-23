export interface Toast {
  id: number
  tone: "success" | "error"
  message: string
}

const LIFETIME = { success: 4000, error: 9000 }

let next = 0

export const toasts = $state<Toast[]>([])

export function dismiss(id: number) {
  const index = toasts.findIndex(toast => toast.id === id)
  if (index >= 0) toasts.splice(index, 1)
}

export function notify(tone: Toast["tone"], message: string) {
  const id = next
  next += 1

  toasts.push({ id, tone, message })
  setTimeout(() => dismiss(id), LIFETIME[tone])
}

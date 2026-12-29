import { create } from 'zustand'

export type ToastKind = 'info' | 'success' | 'error'

interface Toast {
  id: number
  message: string
  kind: ToastKind
}

let next = 0

export const useToast = create<{
  toasts: Toast[]
  show: (message: string, kind?: ToastKind) => void
  dismiss: (id: number) => void
}>()((set, get) => ({
  toasts: [],
  show: (message, kind = 'info') => {
    const id = next++
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }))
    // Errors wait to be read
    if (kind !== 'error') setTimeout(() => get().dismiss(id), 4000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

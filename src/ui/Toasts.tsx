import { t } from '../i18n'
import { X } from 'lucide-react'
import { useToast } from '../store/toast'

export function Toasts() {
  const { toasts, dismiss } = useToast()
  return (
    <div className="toasts">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast card toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <span>{t(toast.message)}</span>
          <button type="button" className="tool-button" aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}

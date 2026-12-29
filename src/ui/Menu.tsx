import { t } from '../i18n'
import { Check, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface MenuItem {
  label: string
  icon?: ReactNode
  shortcut?: string
  disabled?: boolean
  destructive?: boolean
  /** Makes the item one choice of a set. */
  checked?: boolean
  /** An on/off switch, when `checked` is not one choice of a set. */
  checkbox?: boolean
  onSelect?: () => void
  items?: MenuItem[]
}

interface ListProps {
  items: MenuItem[]
  label: string
  /** Closes the whole menu; `restore` puts focus back on the trigger. */
  onClose: (restore: boolean) => void
  /** Present in a submenu: closes just this level. */
  onBack?: () => void
}

function MenuList({ items, label, onClose, onBack }: ListProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [openSub, setOpenSub] = useState<number | null>(null)
  const typed = useRef({ text: '', at: 0 })

  const entries = () => [...ref.current!.querySelectorAll<HTMLButtonElement>(':scope > div > button')]

  useEffect(() => entries()[0]?.focus(), [])

  const onKeyDown = (event: KeyboardEvent) => {
    const all = entries()
    const index = all.indexOf(document.activeElement as HTMLButtonElement)
    if (index < 0) return
    const { key } = event
    let next: number | null = null

    if (key === 'ArrowDown') next = (index + 1) % all.length
    else if (key === 'ArrowUp') next = (index - 1 + all.length) % all.length
    else if (key === 'Home') next = 0
    else if (key === 'End') next = all.length - 1
    else if (key === 'ArrowRight' && items[index].items) setOpenSub(index)
    else if (key === 'ArrowLeft' && onBack) onBack()
    else if (key === 'Escape') (onBack ?? (() => onClose(true)))()
    else if (key === 'Tab') onClose(true)
    else if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey) {
      const now = Date.now()
      const text = (now - typed.current.at < 500 ? typed.current.text : '') + key.toLowerCase()
      typed.current = { text, at: now }
      const from = text.length > 1 ? index : index + 1
      for (let i = 0; i < all.length; i++) {
        const candidate = (from + i) % all.length
        if (items[candidate].label.toLowerCase().startsWith(text)) {
          next = candidate
          break
        }
      }
    } else return

    event.stopPropagation()
    if (key !== 'Tab') event.preventDefault()
    if (next !== null) all[next].focus()
  }

  return (
    <div ref={ref} className="menu card" role="menu" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item, i) => (
        <div key={item.label} className="menu-row" onMouseLeave={() => setOpenSub(null)}>
          <button
            type="button"
            role={item.checked === undefined ? 'menuitem' : item.checkbox ? 'menuitemcheckbox' : 'menuitemradio'}
            aria-checked={item.checked}
            aria-disabled={item.disabled || undefined}
            aria-haspopup={item.items ? 'menu' : undefined}
            aria-expanded={item.items ? openSub === i : undefined}
            className={item.destructive ? 'menu-item destructive' : 'menu-item'}
            tabIndex={-1}
            onMouseEnter={(event) => {
              event.currentTarget.focus()
              setOpenSub(item.items && !item.disabled ? i : null)
            }}
            onClick={() => {
              if (item.disabled) return
              if (item.items) return setOpenSub(i)
              onClose(true)
              item.onSelect?.()
            }}
          >
            <span className="menu-icon">{item.checked ? <Check size={16} /> : item.icon}</span>
            <span className="menu-label">{t(item.label)}</span>
            {item.shortcut && <kbd>{item.shortcut}</kbd>}
            {item.items && <ChevronRight size={16} />}
          </button>
          {item.items && openSub === i && (
            <MenuList
              items={item.items}
              label={t(item.label)}
              onClose={onClose}
              onBack={() => {
                setOpenSub(null)
                entries()[i]?.focus()
              }}
            />
          )}
        </div>
      ))}
    </div>
  )
}

export function Menu({ label, icon, items }: { label: string; icon: ReactNode; items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current!.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', outside, true)
    return () => window.removeEventListener('pointerdown', outside, true)
  }, [open])

  return (
    <div ref={root} className="menu-root">
      <button
        ref={trigger}
        type="button"
        className="tool-button card"
        aria-label={t(label)}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {icon}
      </button>
      {open && (
        <MenuList
          items={items}
          label={label}
          onClose={(restore) => {
            setOpen(false)
            if (restore) trigger.current?.focus()
          }}
        />
      )}
    </div>
  )
}

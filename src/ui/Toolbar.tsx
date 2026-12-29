import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

/** A row of tool buttons that is one tab stop; arrow keys move inside it. */
export function Toolbar({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLButtonElement | null>(null)

  const buttons = () => [...ref.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]

  const setStop = (stop: HTMLButtonElement | undefined) => {
    for (const button of buttons()) button.tabIndex = button === stop ? 0 : -1
    current.current = stop ?? null
  }

  useEffect(() => {
    const all = buttons()
    const kept = all.find((b) => b === current.current)
    setStop(kept ?? all.find((b) => b.getAttribute('aria-pressed') === 'true') ?? all[0])
  })

  const onKeyDown = (event: KeyboardEvent) => {
    const all = buttons()
    const index = all.indexOf(event.target as HTMLButtonElement)
    const target = {
      ArrowRight: (index + 1) % all.length,
      ArrowLeft: (index - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[event.key]
    if (index < 0 || target === undefined) return
    event.preventDefault()
    all[target].focus()
  }

  return (
    <div
      ref={ref}
      className="toolbar card"
      role="toolbar"
      aria-label={label}
      onKeyDown={onKeyDown}
      onFocus={(event) => setStop(event.target as EventTarget as HTMLButtonElement)}
    >
      {children}
    </div>
  )
}

export function ToolbarDivider() {
  return <span className="toolbar-divider" role="separator" aria-orientation="vertical" />
}

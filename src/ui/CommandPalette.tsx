import { t } from '../i18n'
import { useEffect, useState, type KeyboardEvent } from 'react'
import { getCommands, type Command } from '../commands'
import { Dialog } from './Dialog'

/** Mounted only while open. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const [commands] = useState(getCommands)

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = commands.filter((c) => !c.disabled && words.every((w) => `${c.label} ${t(c.label)}`.toLowerCase().includes(w)))
  const active = Math.min(index, matches.length - 1)

  // Braces matter: scrollIntoView can return a promise, which React would take for a clean-up
  useEffect(() => {
    document.getElementById(`command-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (command: Command) => {
    onClose()
    command.run()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (step && matches.length) {
      event.preventDefault()
      setIndex((active + step + matches.length) % matches.length)
    } else if (event.key === 'Enter' && matches[active]) {
      event.preventDefault()
      run(matches[active])
    }
  }

  return (
    <Dialog open title="Command palette" onClose={onClose}>
      <input
        className="search"
        data-autofocus
        role="combobox"
        aria-label={t('Search commands')}
        aria-expanded
        aria-controls="commands"
        aria-activedescendant={matches.length ? `command-${active}` : undefined}
        placeholder={t('What do you want to do?')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setIndex(0)
        }}
        onKeyDown={onKeyDown}
      />
      <ul id="commands" className="results" role="listbox" aria-label="Commands">
        {matches.map((command, i) => (
          <li
            key={command.label}
            id={`command-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setIndex(i)}
            onClick={() => run(command)}
          >
            <span>{t(command.label)}</span>
            {command.shortcut && <kbd>{command.shortcut}</kbd>}
          </li>
        ))}
      </ul>
      {!matches.length && <p>{t('No command matches that.')}</p>}
    </Dialog>
  )
}

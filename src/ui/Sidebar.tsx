import { t } from '../i18n'
import { Download, Plus, Upload, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { showElement } from '../canvas/navigate'
import { renderImage } from '../export/image'
import { findText } from '../scene/find'
import type { LibraryItem } from '../scene/library'
import { useEditor } from '../store/editor'
import { addSelectionToLibrary, exportLibrary, importLibrary, insertItem, loadLibrary, removeItem, useLibrary } from '../store/library'
import { useTheme } from '../store/theme'
import { useUi, type SidebarTab } from '../store/ui'
import { Button } from './Button'

export const LIBRARY_DRAG = 'application/x-sketchboard-item'

const isDark = () => {
  const { theme } = document.documentElement.dataset
  return theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
}

function Thumbnail({ item }: { item: LibraryItem }) {
  const theme = useTheme((s) => s.preference)
  const [src, setSrc] = useState<string>()

  useEffect(() => {
    let stale = false
    const options = { scale: 1, withBackground: false, dark: isDark(), embed: false }
    renderImage({ elements: item.elements, files: item.files, background: 'bg' }, options).then(
      (canvas) => !stale && setSrc(canvas.toDataURL()),
    )
    return () => {
      stale = true
    }
  }, [item, theme])

  return src ? <img src={src} alt="" /> : null
}

function Library() {
  const items = useLibrary((s) => s.items)
  const some = useEditor((s) => s.selectedIds.length > 0)

  useEffect(() => {
    loadLibrary()
  }, [])

  return (
    <>
      <div className="sidebar-actions">
        <Button size="sm" variant="primary" disabled={!some} onClick={addSelectionToLibrary}>
          <Plus size={16} />
          {t('Add selection')}
        </Button>
        <Button size="sm" onClick={importLibrary}>
          <Upload size={16} />
          {t('Import')}
        </Button>
        <Button size="sm" disabled={!items.length} onClick={exportLibrary}>
          <Download size={16} />
          {t('Export')}
        </Button>
      </div>
      {!items.length && (
        <p className="sidebar-empty">{t('Keep shapes you reuse here. Select them on the board, then choose Add selection.')}</p>
      )}
      <ul className="library">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="library-item"
              title={item.name}
              aria-label={`Insert ${item.name}`}
              draggable
              onDragStart={(event) => event.dataTransfer.setData(LIBRARY_DRAG, item.id)}
              onClick={() => insertItem(item.id)}
            >
              <Thumbnail item={item} />
            </button>
            <button type="button" className="library-remove" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}>
              <X size={12} />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Find() {
  const elements = useEditor((s) => s.elements)
  const [query, setQuery] = useState('')
  const [current, setCurrent] = useState(-1)
  const matches = findText(elements, query)

  const go = (index: number) => {
    setCurrent(index)
    showElement(matches[index].id)
  }

  return (
    <>
      <input
        id="find-input"
        className="search"
        autoFocus
        aria-label="Find text on the board"
        placeholder={t('Find text')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setCurrent(-1)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !matches.length) return
          event.preventDefault()
          go((current + (event.shiftKey ? -1 : 1) + matches.length) % matches.length)
        }}
      />
      <p className="sidebar-empty" role="status">
        {!query.trim() ? t('Searches text, labels and frame names.') : matches.length ? `${matches.length} found` : t('Nothing found.')}
      </p>
      <ul className="results">
        {matches.map((el, i) => (
          <li key={el.id}>
            <button type="button" aria-current={i === current || undefined} onClick={() => go(i)}>
              {el.text}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

const TABS: { value: SidebarTab; label: string }[] = [
  { value: 'library', label: 'Library' },
  { value: 'find', label: 'Find' },
]

export function Sidebar() {
  const { sidebar, openSidebar } = useUi()
  if (!sidebar) return null

  return (
    <aside className="sidebar" aria-label="Sidebar" onKeyDown={(event) => event.key === 'Escape' && openSidebar(null)}>
      <header>
        <div role="tablist" aria-label="Sidebar">
          {TABS.map((tab) => (
            <button key={tab.value} type="button" role="tab" aria-selected={sidebar === tab.value} onClick={() => openSidebar(tab.value)}>
              {t(tab.label)}
            </button>
          ))}
        </div>
        <button type="button" className="tool-button" aria-label="Close sidebar" onClick={() => openSidebar(null)}>
          <X size={20} />
        </button>
      </header>
      <div className="sidebar-body" role="tabpanel">
        {sidebar === 'library' ? <Library /> : <Find />}
      </div>
    </aside>
  )
}

import { create } from 'zustand'

export type DialogName = 'export' | 'reset' | 'palette' | 'link' | 'present' | 'mermaid' | 'embed'
export type SidebarTab = 'library' | 'find'
export type Language = 'en' | 'ta'

type Flag = 'grid' | 'minimap' | 'shapes'

const KEY = 'sketchboard-view'

function load(): Record<Flag, boolean> & { language: Language } {
  let saved: Partial<Record<Flag | 'language', unknown>> = {}
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    // unreadable or blocked: start from the defaults
  }
  return {
    grid: saved.grid === true,
    minimap: saved.minimap === true,
    shapes: saved.shapes === true,
    language: saved.language === 'ta' ? 'ta' : 'en',
  }
}

function save({ grid, minimap, shapes, language }: ReturnType<typeof load>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ grid, minimap, shapes, language }))
  } catch {
    // storage is blocked: the choice lasts until the page closes
  }
}

/** What is open and which view aids are on. */
export const useUi = create<{
  dialog: DialogName | null
  sidebar: SidebarTab | null
  grid: boolean
  minimap: boolean
  /** Draw to shape: the pencil turns rough shapes into clean ones. */
  shapes: boolean
  language: Language
  /** Web pages the person has asked to load, and the one taking the pointer. */
  loadedEmbeds: string[]
  activeEmbed: string | null
  setLanguage: (language: Language) => void
  openDialog: (dialog: DialogName | null) => void
  openSidebar: (sidebar: SidebarTab | null) => void
  toggle: (key: Flag) => void
}>()((set, get) => ({
  dialog: null,
  sidebar: null,
  ...load(),
  loadedEmbeds: [],
  activeEmbed: null,
  setLanguage: (language) => {
    set({ language })
    save(get())
  },
  openDialog: (dialog) => set({ dialog }),
  openSidebar: (sidebar) => set({ sidebar }),
  toggle: (key) => {
    set({ [key]: !get()[key] })
    save(get())
  },
}))

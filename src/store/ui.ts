import { create } from 'zustand'

export type DialogName = 'export' | 'reset' | 'palette' | 'link' | 'present'
export type SidebarTab = 'library' | 'find'

const KEY = 'sketchboard-view'

function load(): { grid: boolean; minimap: boolean } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { grid: saved.grid === true, minimap: saved.minimap === true }
  } catch {
    return { grid: false, minimap: false }
  }
}

/** What is open and which view aids are on. */
export const useUi = create<{
  dialog: DialogName | null
  sidebar: SidebarTab | null
  grid: boolean
  minimap: boolean
  openDialog: (dialog: DialogName | null) => void
  openSidebar: (sidebar: SidebarTab | null) => void
  toggle: (key: 'grid' | 'minimap') => void
}>()((set, get) => ({
  dialog: null,
  sidebar: null,
  ...load(),
  openDialog: (dialog) => set({ dialog }),
  openSidebar: (sidebar) => set({ sidebar }),
  toggle: (key) => {
    set({ [key]: !get()[key] })
    try {
      localStorage.setItem(KEY, JSON.stringify({ grid: get().grid, minimap: get().minimap }))
    } catch {
      // storage is blocked: the choice lasts until the page closes
    }
  },
}))

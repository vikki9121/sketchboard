import { create } from 'zustand'

export type ThemePreference = 'system' | 'light' | 'dark'

const KEY = 'sketchboard-theme'

function load(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

/** tokens.css follows the system unless data-theme says otherwise. */
function apply(preference: ThemePreference) {
  if (preference === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = preference
}

export const useTheme = create<{ preference: ThemePreference; setPreference: (p: ThemePreference) => void }>()(
  (set) => ({
    preference: load(),
    setPreference: (preference) => {
      apply(preference)
      try {
        localStorage.setItem(KEY, preference)
      } catch {
        // storage is blocked: the choice lasts until the page closes
      }
      set({ preference })
    },
  }),
)

apply(useTheme.getState().preference)

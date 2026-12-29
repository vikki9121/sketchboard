import { createScene, restore, serialize } from '../scene/scene'
import { useEditor } from '../store/editor'
import { read, write } from './db'

const KEY = 'current'
const DELAY_MS = 300

async function load() {
  const text = await read(KEY)
  if (text === undefined) return createScene()
  const result = restore(text)
  // Keep the original before autosave can overwrite what we could not read
  if (!result?.complete) await write(`backup-${Date.now()}`, text)
  return result?.scene ?? createScene()
}

/** Restores the saved scene, then saves every change. Returns a function that stops it. */
export function startAutosave(): () => void {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let unsubscribe = () => {}
  let revision = 0
  let dirty = false

  const save = () => {
    clearTimeout(timer)
    if (!dirty) return
    dirty = false
    const saving = revision
    const { elements, files, view, background } = useEditor.getState()
    write(KEY, serialize({ ...createScene(), elements, files, appState: { ...view, background } })).then(
      () => {
        if (saving === revision) useEditor.setState({ saveState: 'saved' })
      },
      () => {
        dirty = true
        useEditor.setState({ saveState: 'error' })
      },
    )
  }

  const onHide = () => {
    if (document.visibilityState === 'hidden') save()
  }

  load().then(
    (scene) => {
      if (stopped) return
      useEditor.getState().hydrate(scene)
      useEditor.setState({ saveState: 'saved' })
      unsubscribe = useEditor.subscribe((state, previous) => {
        const saved = ['elements', 'files', 'view', 'background'] as const
        if (saved.every((key) => state[key] === previous[key])) return
        revision++
        dirty = true
        if (state.saveState !== 'pending') useEditor.setState({ saveState: 'pending' })
        clearTimeout(timer)
        timer = setTimeout(save, DELAY_MS)
      })
      document.addEventListener('visibilitychange', onHide)
      window.addEventListener('pagehide', save)
    },
    () => {
      // Nothing was read, so nothing may be written over it
      if (stopped) return
      useEditor.getState().hydrate(createScene())
      useEditor.setState({ saveState: 'error' })
    },
  )

  return () => {
    stopped = true
    save()
    unsubscribe()
    document.removeEventListener('visibilitychange', onHide)
    window.removeEventListener('pagehide', save)
  }
}

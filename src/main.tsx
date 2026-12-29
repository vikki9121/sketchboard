import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/caveat/400.css'
import '@fontsource/caveat/700.css'
import './styles/tokens.css'
import './styles/app.css'
import './ui/ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Design } from './pages/Design'
import { Editor } from './pages/Editor'
import './store/theme'

const isDesign = location.pathname.replace(/\/(index\.html)?$/, '').endsWith('/design')

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isDesign ? <Design /> : <Editor />}</StrictMode>,
)

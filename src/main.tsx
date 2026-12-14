import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import './index.css'
import App from './App.tsx'
import { cleanObsoleteStorage } from './services/storageHygiene'
import { APP_LANG } from './i18n/lang'

cleanObsoleteStorage()

async function boot() {
  if (import.meta.env.DEV) {
    await (await import('./dev/devCollection')).loadDevCollection()
  }
  if (APP_LANG === 'en') {
    const [{ startDomTranslator }, dict] = await Promise.all([
      import('./i18n/domTranslator'),
      import('./i18n/en.json'),
    ])
    startDomTranslator(dict.default)
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()

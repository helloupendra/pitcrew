import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { readToken } from './api'
import { App } from './App'
import './styles.css'

readToken()
// Pages fill in after they load, so the browser's remembered scroll position would land in the wrong place.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

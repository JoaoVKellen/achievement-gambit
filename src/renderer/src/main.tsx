import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ToastView, readToast, readToastStyling } from './Toast'
import { OverlayView, overlayMode } from './Overlay'
import { PinnedView } from './Pinned'
import { QuickSearchView, isQuickSearch } from './QuickSearch'

const toast = readToast(window.location.search)
const overlay = overlayMode(window.location.search)
const quick = isQuickSearch(window.location.search)
if (toast || quick) {
  // janelas do pop-up de conquista e da procura rápida: transparentes, só o cartão
  document.documentElement.style.background = 'transparent'
  document.body.style.margin = '0'
  document.body.style.background = 'transparent'
  document.body.style.overflow = 'hidden'
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {toast ? <ToastView toast={toast} look={readToastStyling(window.location.search)} /> : overlay === 'quick' ? <OverlayView /> : overlay === 'pinned' ? <PinnedView /> : quick ? <QuickSearchView /> : <App />}
  </React.StrictMode>
)

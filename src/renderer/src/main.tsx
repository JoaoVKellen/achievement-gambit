import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ToastView, readToast } from './Toast'
import { OverlayView, isOverlay } from './Overlay'

const toast = readToast(window.location.search)
const overlay = isOverlay(window.location.search)
if (toast) {
  // janela do pop-up de conquista: transparente, só o cartão
  document.documentElement.style.background = 'transparent'
  document.body.style.margin = '0'
  document.body.style.background = 'transparent'
  document.body.style.overflow = 'hidden'
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {toast ? <ToastView toast={toast} /> : overlay ? <OverlayView /> : <App />}
  </React.StrictMode>
)

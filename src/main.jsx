import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { attemptChunkReloadOnce } from './lib/lazyWithRetry.js'
import './index.css'

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    if (attemptChunkReloadOnce()) {
      event.preventDefault()
    }
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)


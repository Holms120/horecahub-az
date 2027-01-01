import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "https://6e3acc7df24799973cb7aa9be2ec2844@o4511651001335808.ingest.de.sentry.io/4511651014967376",
});

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import '@fontsource-variable/inter/index.css'
import './index.css'
import './i18n/index.js'
import App, { preloadRoute } from './App.jsx'
import { splitLang } from './lib/urls'
import { setInitialData } from './lib/initialData'
import { seedCategories } from './hooks/useCategories'

// Last-resort guard: anything that throws before/while React mounts leaves an
// empty #root and a blank page that <ErrorBoundary> can never catch, because
// React is not running yet. Show something the user can act on, and report it.
async function start() {
  const { prefix, path } = splitLang(window.location.pathname)

  const json = document.getElementById('__DATA__')?.textContent
  if (json) {
    const data = JSON.parse(json)
    setInitialData(data)
    seedCategories(data.categories)
  }

  // The server's HTML stays on screen until the page's own code is here. If
  // that download fails, render anyway: <ErrorBoundary> handles stale chunks.
  await preloadRoute(path).catch(() => {})

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <HelmetProvider>
        <App basename={prefix} />
      </HelmetProvider>
    </StrictMode>,
  )
}

start().catch(e => {
  Sentry.captureException(e)
  const root = document.getElementById('root')
  if (root) {
    root.innerHTML =
      '<div style="padding:2rem;font:16px system-ui;text-align:center">' +
      '<p>Sayt yüklənmədi. Səhifəni yeniləyin.</p>' +
      '<button onclick="location.reload()" style="margin-top:1rem;padding:.6rem 1.2rem;' +
      'border:0;border-radius:.75rem;background:#2563eb;color:#fff;font-weight:600">Yenilə</button>' +
      '</div>'
  }
})

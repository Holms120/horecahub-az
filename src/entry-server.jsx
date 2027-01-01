import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import i18n from './i18n'
import { AppShell, preloadAllRoutes } from './App'
import { seedCategories } from './hooks/useCategories'
import { setInitialData } from './lib/initialData'
import { takeSeo } from './lib/seoCollector'
import { seoTags, seoTagsToHtml } from './lib/seoTags'
import { localizedPath, splitLang } from './lib/urls'
import { loadCategories, loadPage, sitemapEntries } from './server/data'

const EDGE_CACHE = 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400'
const EDGE_CACHE_SHORT = 'public, max-age=0, s-maxage=60'

const SEO_BLOCK = /<!--seo:start-->[\s\S]*<!--seo:end-->/
const ROOT = '<div id="root"></div>'

// Function replacements throughout: page text may contain `$&` and the like.
function fill(template, { lang, head, body = '', data }) {
  let html = template.replace('<html lang="az">', () => `<html lang="${lang}">`)
  if (head) html = html.replace(SEO_BLOCK, () => head)
  const json = data
    ? `<script type="application/json" id="__DATA__">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
    : ''
  return html.replace(ROOT, () => `<div id="root">${body}</div>${json}`)
}

const html = (status, body, cache) => ({
  status,
  headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache },
  body,
})

// → { status, headers, body }. `url` is the path and query the visitor asked for.
export async function renderPage(url, template) {
  const { pathname, searchParams } = new URL(url, 'https://horecahub.az')
  const { lang, prefix, path } = splitLang(pathname)

  let result, categories
  try {
    ;[result, categories] = await Promise.all([loadPage(path, searchParams), loadCategories(), preloadAllRoutes()])
  } catch (e) {
    // Database trouble: hand over the plain app, which has its own error
    // states. Never a 404, and never cached.
    console.error('render failed', url, e)
    return html(200, fill(template, { lang }), 'no-store')
  }

  if (result.redirect) {
    for (const key of result.dropQuery || []) searchParams.delete(key)
    const qs = searchParams.toString()
    const location = localizedPath(lang, result.redirect) + (qs ? `?${qs}` : '')
    return { status: 301, headers: { Location: location, 'Cache-Control': EDGE_CACHE }, body: '' }
  }

  // A listing that is not public: gone for the world, but its owner or an
  // admin may still open it once the browser has signed them in.
  if (result.missing && /^\/(listings|profile)\//.test(path)) {
    const head = seoTagsToHtml(seoTags({ title: 'HorecaHub', path, noindex: true, lang }))
    return html(404, fill(template, { lang, head, data: { categories } }), EDGE_CACHE_SHORT)
  }

  // From here to takeSeo() nothing may await: the language, the data and the
  // category cache are module-level and shared by concurrent requests.
  i18n.changeLanguage(lang)
  seedCategories(categories)
  setInitialData(result.data)
  takeSeo()
  const body = renderToString(
    <StaticRouter location={pathname + (searchParams.size ? `?${searchParams}` : '')} basename={prefix || undefined}>
      <AppShell />
    </StaticRouter>,
  )
  const tags = takeSeo()
  setInitialData(null)

  return html(
    result.missing ? 404 : 200,
    fill(template, { lang, head: tags && seoTagsToHtml(tags), body, data: { ...result.data, categories } }),
    result.missing ? EDGE_CACHE_SHORT : EDGE_CACHE,
  )
}

export async function renderSitemap() {
  const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const entries = await sitemapEntries()
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(e => `<url><loc>${xml(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}${
  (e.alternates || []).map(([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${xml(href)}"/>`).join('')
}</url>`).join('\n')}
</urlset>
`
  return {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
    body,
  }
}

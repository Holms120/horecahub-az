import template from '../server-build/template.js'

export default async function handler(req, res) {
  let out
  try {
    // req.url is the address the visitor asked for, not the rewrite target. If
    // that ever stops being true, serve the plain app instead of a 404 for all.
    if (req.url.startsWith('/api/')) throw new Error('original URL is not available')
    // Loaded here, not at the top: if the renderer itself is broken, visitors
    // still get the app instead of an error page.
    const { renderPage } = await import('../server-build/entry-server.js')
    out = await renderPage(req.url, template)
  } catch (e) {
    console.error('api/render', req.url, e)
    out = { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, body: template }
  }
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v)
  res.statusCode = out.status
  res.end(out.body)
}

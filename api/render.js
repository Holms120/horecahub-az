import { renderPage } from '../server-build/entry-server.js'
import template from '../server-build/template.js'

export default async function handler(req, res) {
  let out
  try {
    // req.url is the address the visitor asked for, not the rewrite target. If
    // that ever stops being true, serve the plain app instead of a 404 for all.
    if (req.url.startsWith('/api/')) throw new Error('original URL is not available')
    out = await renderPage(req.url, template)
  } catch (e) {
    console.error('api/render', req.url, e)
    out = { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, body: template }
  }
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v)
  res.statusCode = out.status
  res.end(out.body)
}

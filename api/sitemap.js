import { renderSitemap } from '../server-build/entry-server.js'

export default async function handler(req, res) {
  try {
    const out = await renderSitemap()
    for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v)
    res.end(out.body)
  } catch (e) {
    // 503 tells Google to keep the sitemap it has and come back later.
    console.error('api/sitemap', e)
    res.statusCode = 503
    res.setHeader('Cache-Control', 'no-store')
    res.end()
  }
}

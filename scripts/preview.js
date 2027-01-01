// Local stand-in for Vercel: static files, then the same rewrites as vercel.json.
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import render from '../api/render.js'
import sitemap from '../api/sitemap.js'

const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.html': 'text/html' }
const APP_ONLY = /^(?:\/(?:ru|en))?\/(?:admin|sell|login|register|forgot-password|reset-password|messages|edit-profile|listings\/[^/]+\/edit)$/
const port = Number(process.env.PORT) || 4173

createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  const file = join('dist', APP_ONLY.test(path) ? 'app.html' : path)
  if (path === '/sitemap.xml') return sitemap(req, res)
  if (!path.includes('..') && existsSync(file) && statSync(file).isFile()) {
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream')
    return res.end(readFileSync(file))
  }
  if (path.includes('.') || path.startsWith('/assets/')) { res.statusCode = 404; return res.end('Not found') }
  return render(req, res)
}).listen(port, () => console.log(`http://localhost:${port}`))

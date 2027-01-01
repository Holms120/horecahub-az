// Runs after both Vite builds. index.html must not stay in dist/: Vercel serves
// files before rewrites, so it would answer "/" instead of api/render.js.
//   dist/app.html            → pages that are never rendered on the server
//   server-build/template.js → the same HTML as a module for api/render.js
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const html = readFileSync('dist/index.html', 'utf8')
for (const marker of ['<!--seo:start-->', '<!--seo:end-->', '<div id="root"></div>', '<html lang="az">']) {
  if (!html.includes(marker)) throw new Error(`postbuild: ${marker} is missing from index.html`)
}
writeFileSync('server-build/template.js', `export default ${JSON.stringify(html)}\n`)
renameSync('dist/index.html', 'dist/app.html')

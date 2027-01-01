// Server only: <Seo> reports its tags here during the (synchronous) render.
let collected = null
export function collectSeo(tags) { collected = tags }
export function takeSeo() {
  const tags = collected
  collected = null
  return tags
}

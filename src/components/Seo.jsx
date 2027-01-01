import { useEffect } from 'react'
import { Helmet } from 'react-helmet-async'

const SITE = 'https://horecahub.az'

// Collapses whitespace and cuts at a word boundary, for use in meta descriptions.
export function metaText(text, max = 155) {
  const clean = (text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max).replace(/\s+\S*$/, '')}…`
}

// `path` is the page's own clean path: no query string, so filtered and
// searched variants of /listings all point at /listings.
export default function Seo({ title, description, path, image, type = 'website', noindex = false }) {
  const url = `${SITE}${path}`

  // index.html ships generic tags for crawlers that do not run JavaScript
  // (WhatsApp, Facebook). React does not replace them, so drop them here or
  // the page ends up with two descriptions and two sets of og: tags.
  useEffect(() => {
    document.head.querySelectorAll('[data-seo-fallback]').forEach(el => el.remove())
  }, [])

  return (
    <Helmet>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {noindex ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={url} />}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:image" content={image || `${SITE}/og-image.png`} />
    </Helmet>
  )
}

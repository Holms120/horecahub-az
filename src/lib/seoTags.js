import { SITE, LANGS, isLocalizedPath, localizedPath } from './urls'

const OG_LOCALE = { az: 'az_AZ', ru: 'ru_RU', en: 'en_US' }

// Collapses whitespace and cuts at a word boundary, for use in meta descriptions.
export function metaText(text, max = 155) {
  const clean = (text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max).replace(/\s+\S*$/, '')}…`
}

// The head tags of a page as plain data, so the browser (Helmet) and the
// server (HTML string) can never disagree.
//
// `path` is the page's own clean path without language prefix or query
// string, so filtered and searched variants of /listings all point at it.
export function seoTags({ title, description, path, image, type = 'website', noindex = false, jsonLd, lang = 'az' }) {
  const localized = isLocalizedPath(path)
  const url = SITE + (localized ? localizedPath(lang, path) : path)
  const tags = [{ tag: 'title', text: title }]
  const meta = attrs => tags.push({ tag: 'meta', attrs })
  const link = attrs => tags.push({ tag: 'link', attrs })

  if (description) meta({ name: 'description', content: description })
  if (noindex) {
    meta({ name: 'robots', content: 'noindex' })
  } else {
    link({ rel: 'canonical', href: url })
    if (localized) {
      for (const l of LANGS) link({ rel: 'alternate', hrefLang: l, href: SITE + localizedPath(l, path) })
      link({ rel: 'alternate', hrefLang: 'x-default', href: SITE + path })
    }
  }
  meta({ property: 'og:type', content: type })
  meta({ property: 'og:url', content: url })
  meta({ property: 'og:title', content: title })
  if (description) meta({ property: 'og:description', content: description })
  meta({ property: 'og:image', content: image || `${SITE}/og-image.png` })
  meta({ property: 'og:locale', content: OG_LOCALE[lang] })

  if (!noindex) {
    for (const ld of [].concat(jsonLd || []).filter(Boolean)) {
      tags.push({
        tag: 'script',
        attrs: { type: 'application/ld+json' },
        // `<` is escaped so a listing text can never close the script tag.
        text: JSON.stringify({ '@context': 'https://schema.org', ...ld }).replace(/</g, '\\u003c'),
      })
    }
  }
  return tags
}

const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// data-seo-fallback: Seo.jsx drops these once the app has mounted its own.
export function seoTagsToHtml(tags) {
  return tags.map(({ tag, attrs = {}, text }) => {
    const a = Object.entries(attrs).map(([k, v]) => ` ${k.toLowerCase()}="${escape(v)}"`).join('')
    if (tag === 'meta' || tag === 'link') return `<${tag} data-seo-fallback${a} />`
    return `<${tag} data-seo-fallback${a}>${tag === 'script' ? text : escape(text)}</${tag}>`
  }).join('\n    ')
}

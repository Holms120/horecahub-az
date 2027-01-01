// Single source of truth for public URLs. Used by the client router, by the
// server renderer (src/entry-server.jsx) and by the sitemap.

export const SITE = 'https://horecahub.az'
export const LANGS = ['az', 'ru', 'en']

// ── Languages ────────────────────────────────────────────────────────────
// Azerbaijani lives at the root, the other languages under /ru and /en.

export function splitLang(pathname) {
  const m = /^\/(ru|en)(?=\/|$)/.exec(pathname)
  if (!m) return { lang: 'az', prefix: '', path: pathname || '/' }
  return { lang: m[1], prefix: m[0], path: pathname.slice(m[0].length) || '/' }
}

// Pages whose own text is translated. Listings and profiles are written by
// users in one language, so they have a single, unprefixed canonical URL.
const LOCALIZED =
  /^\/(?:listings|suppliers|about|contact|how-it-works|blog(?:\/[^/]+)?|kateqoriya\/[^/]+)?$/

export function isLocalizedPath(path) {
  return LOCALIZED.test(path)
}

export function localizedPath(lang, path) {
  if (lang === 'az') return path
  return path === '/' ? `/${lang}` : `/${lang}${path}`
}

// ── Slugs ────────────────────────────────────────────────────────────────

const TRANSLIT = {
  ə: 'e', ı: 'i', ö: 'o', ü: 'u', ğ: 'g', ş: 's', ç: 'c',
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'c', ш: 's', щ: 's',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

export function slugify(text, max = 60) {
  const slug = String(text || '')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[əıöüğşçа-яё]/g, ch => TRANSLIT[ch] ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (slug.length <= max) return slug
  return slug.slice(0, max + 1).replace(/-[^-]*$/, '').slice(0, max)
}

// ── Listings: /listings/<slug>-<first 8 characters of the UUID> ──────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function listingPath({ id, title }) {
  return `/listings/${slugify(title) || 'elan'}-${String(id).slice(0, 8)}`
}

// Accepts both the new form and the old full-UUID links that are already out
// in WhatsApp chats and in Google.
export function parseListingParam(param) {
  const p = String(param || '')
  if (UUID.test(p)) return { uuid: p.toLowerCase() }
  const m = /(?:^|-)([0-9a-f]{8})$/i.exec(p)
  return m ? { short: m[1].toLowerCase() } : null
}

// PostgREST cannot LIKE a uuid column, but uuids sort, so a prefix is a range.
export function shortIdRange(short) {
  return [`${short}-0000-0000-0000-000000000000`, `${short}-ffff-ffff-ffff-ffffffffffff`]
}

// ── Categories: /kateqoriya/<slug> ───────────────────────────────────────
// Fixed on purpose: renaming a category in the admin panel must not change
// its URL. New categories fall back to their id.

const CATEGORY_SLUGS = {
  kitchen: 'metbex-avadanligi',
  coffee: 'qehve-bar',
  cold: 'soyutma-texnikasi',
  service: 'servis-avadanligi',
  furniture: 'mebel-dekor',
  tableware: 'qab-qacaq',
  staff: 'kadrlar',
  suppliers: 'techizatcilar',
  consulting: 'konsaltinq',
  software: 'proqram-teminati',
  training: 'telim-kurslar',
  packaging: 'qablasdirma',
  business_sale: 'biznes-satisi',
  food_ingredients: 'yeyinti-mehsullari',
  hygiene: 'gigiyena-sanitariya',
  alcohol: 'alkoqollu-ickiler',
  textile: 'tekstil-forma',
  maintenance: 'texniki-xidmet',
  print_ads: 'reklam-cap',
  construction: 'insaat-dizayn',
  legal_finance: 'muhasibat-huquq',
  soft_beverages: 'alkoqolsuz-ickiler',
}
const CATEGORY_BY_SLUG = Object.fromEntries(
  Object.entries(CATEGORY_SLUGS).map(([id, slug]) => [slug, id]),
)

export function categoryPath(id) {
  return `/kateqoriya/${CATEGORY_SLUGS[id] || String(id).replace(/_/g, '-')}`
}

export function categoryIdFromSlug(slug) {
  return CATEGORY_BY_SLUG[slug] || String(slug || '').replace(/-/g, '_')
}

// Below this a category page is too thin to be worth a place in Google: it
// still works for visitors, but is noindex and stays out of the sitemap.
export const MIN_CATEGORY_LISTINGS = 3

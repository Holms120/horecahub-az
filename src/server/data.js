import { supabase } from '../supabaseClient'
import { normalizeListing } from '../lib/normalize'
import { fetchListingByParam } from '../lib/listingQuery'
import { POSTS } from '../pages/Blog'
import {
  LANGS, SITE, MIN_CATEGORY_LISTINGS,
  categoryIdFromSlug, categoryPath, listingPath, localizedPath,
} from '../lib/urls'

const TIMEOUT_MS = 5000
const PAGE_SIZE = 20

// No phone numbers: they are behind a "show number" click on the site, so they
// must not sit in the HTML for scrapers. The browser loads them separately.
const SELLER = 'profiles!left(id, full_name, company_name, account_type, logo_url)'
const CARD = `id, user_id, title, price, condition, city, category, subcategory, images, status, created_at, payment_type, listing_type, skills, ${SELLER}`
const DETAIL = `${CARD}, description, other_description, experience_years, work_type, bio, certifications, requirements`

// Any failed query throws: the caller then serves the plain app, never a 404.
async function run(query) {
  const res = await query.abortSignal(AbortSignal.timeout(TIMEOUT_MS))
  if (res.error) throw new Error(`Supabase: ${res.error.message}`)
  return res
}

// PostgREST returns at most 1000 rows per request.
async function runAll(makeQuery) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data } = await run(makeQuery().range(from, from + 999))
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

let categoriesMemo = { at: 0, value: null }
export async function loadCategories() {
  if (categoriesMemo.value && Date.now() - categoriesMemo.at < 5 * 60 * 1000) return categoriesMemo.value
  const [cats, subs] = await Promise.all([
    run(supabase.from('categories').select('id, label, label_ru, label_en, icon, sort_order').eq('is_active', true).order('sort_order')),
    run(supabase.from('subcategories').select('id, category_id, label, label_ru, label_en, sort_order').eq('is_active', true).order('sort_order')),
  ])
  categoriesMemo = { at: Date.now(), value: { categories: cats.data, subcategories: subs.data } }
  return categoriesMemo.value
}

const active = () => supabase.from('listings').select(CARD).eq('status', 'active')
const normalizeAll = rows => rows.map(normalizeListing)

// ── One loader per page. Each returns { data } for the page's first render,
//    { redirect: path } or { missing: true }. ──

async function home() {
  const [latest, all] = await Promise.all([
    run(active().order('created_at', { ascending: false }).limit(6)),
    runAll(() => supabase.from('listings').select('category, user_id').eq('status', 'active').order('id')),
  ])
  return {
    data: {
      home: {
        listings: normalizeAll(latest.data),
        stats: { listings: all.length, sellers: new Set(all.map(r => r.user_id)).size },
        activeCategoryIds: [...new Set(all.map(r => r.category))],
      },
    },
  }
}

async function catalog(category) {
  let q = supabase.from('listings').select(CARD, { count: 'exact' }).eq('status', 'active')
  if (category) q = q.eq('category', category)
  // Same default tab as the page itself: CVs first, vacancies behind a click.
  if (category === 'staff') q = q.or('listing_type.is.null,listing_type.neq.vacancy')

  const [page, total] = await Promise.all([
    run(q.order('created_at', { ascending: false }).range(0, PAGE_SIZE - 1)),
    category === 'staff'
      ? run(supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('category', category))
      : null,
  ])
  return {
    data: {
      [`listings:${category}`]: {
        category,
        listings: normalizeAll(page.data),
        count: page.count,
        categoryTotal: total ? total.count : page.count,
      },
    },
  }
}

async function listing(param) {
  const { row, missing, error } = await fetchListingByParam(param, DETAIL, AbortSignal.timeout(TIMEOUT_MS))
  if (error) throw new Error(`Supabase: ${error.message}`)
  if (missing) return { missing: true }
  // Old UUID links, and links made before the title was edited.
  if (listingPath(row) !== `/listings/${param}`) return { redirect: listingPath(row) }

  const similar = await run(active().eq('category', row.category).neq('id', row.id).limit(4))
  return {
    data: { [`listing:${param}`]: { listing: normalizeListing(row), similar: normalizeAll(similar.data) } },
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

async function profile(id) {
  if (!UUID.test(id)) return { missing: true }
  const [p, l] = await Promise.all([
    run(supabase.from('profiles')
      .select('id, full_name, company_name, city, account_type, logo_url, description, created_at, supplier_categories')
      .eq('id', id).limit(1)),
    run(active().eq('user_id', id).order('created_at', { ascending: false })),
  ])
  if (!p.data.length) return { missing: true }
  return { data: { [`profile:${id}`]: { profile: p.data[0], listings: normalizeAll(l.data) } } }
}

const suppliersQuery = () => supabase
  .from('profiles')
  .select('id, full_name, company_name, city, logo_url, description, supplier_categories, created_at')
  .eq('account_type', 'supplier')
  .eq('is_blocked', false)
  .order('created_at', { ascending: false })

const STATIC = ['/about', '/contact', '/how-it-works', '/blog', '/terms', '/privacy', '/careers', '/partners']

// `query` is a URLSearchParams of the request.
export async function loadPage(path, query) {
  if (path === '/') return home()
  if (path === '/faq') return { redirect: '/how-it-works' }
  if (STATIC.includes(path)) return {}

  if (path === '/listings') {
    const category = query.get('category')
    if (category && !query.get('q') && !query.get('seller_type')) {
      const { categories } = await loadCategories()
      if (categories.some(c => c.id === category)) return { redirect: categoryPath(category), dropQuery: ['category'] }
    }
    // Searches are rendered by the browser; the server only has the full list.
    return query.get('q') || query.get('seller_type') || category ? {} : catalog('')
  }
  if (path === '/suppliers') {
    return { data: { suppliers: (await run(suppliersQuery())).data } }
  }

  const [, section, param, ...rest] = path.split('/')
  if (!param || rest.length) return { missing: true }
  if (section === 'listings') return listing(param)
  if (section === 'profile') return profile(param)
  if (section === 'blog') return POSTS.some(p => p.id === param) ? {} : { missing: true }
  if (section === 'kateqoriya') {
    const id = categoryIdFromSlug(param)
    const { categories } = await loadCategories()
    if (!categories.some(c => c.id === id)) return { missing: true }
    if (categoryPath(id) !== path) return { redirect: categoryPath(id) }
    return catalog(id)
  }
  return { missing: true }
}

// ── Sitemap ──────────────────────────────────────────────────────────────

export async function sitemapEntries() {
  const [listings, suppliers, { categories }] = await Promise.all([
    runAll(() => supabase.from('listings').select('id, title, category, user_id, created_at').eq('status', 'active').order('id')),
    run(suppliersQuery()),
    loadCategories(),
  ])

  const count = (key) => listings.reduce((m, l) => m.set(l[key], (m.get(l[key]) || 0) + 1), new Map())
  const perCategory = count('category')
  const perSeller = count('user_id')
  const day = ts => (ts ? String(ts).slice(0, 10) : undefined)

  const localized = [
    { path: '/' }, { path: '/listings' }, { path: '/suppliers' },
    ...categories.filter(c => perCategory.get(c.id) >= MIN_CATEGORY_LISTINGS).map(c => ({ path: categoryPath(c.id) })),
    { path: '/blog' },
    ...POSTS.map(p => ({ path: `/blog/${p.id}`, lastmod: p.isoDate })),
    { path: '/about' }, { path: '/contact' }, { path: '/how-it-works' },
  ].flatMap(e => LANGS.map(lang => ({
    loc: SITE + localizedPath(lang, e.path),
    lastmod: e.lastmod,
    alternates: [
      ...LANGS.map(l => [l, SITE + localizedPath(l, e.path)]),
      ['x-default', SITE + e.path],
    ],
  })))

  return [
    ...localized,
    ...suppliers.data
      .filter(s => perSeller.get(s.id) || s.description)
      .map(s => ({ loc: `${SITE}/profile/${s.id}` })),
    ...listings.map(l => ({ loc: SITE + listingPath(l), lastmod: day(l.created_at) })),
  ]
}

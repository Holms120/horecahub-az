import { SITE, categoryPath, isLocalizedPath, listingPath, localizedPath } from './urls'

const abs = (path, lang = 'az') => SITE + (isLocalizedPath(path) ? localizedPath(lang, path) : path)

export const organizationLd = {
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: 'HorecaHub',
  url: `${SITE}/`,
  logo: `${SITE}/apple-touch-icon.png`,
  email: 'horecahub.az@gmail.com',
  sameAs: ['https://www.instagram.com/horecahub.az'],
}

export const websiteLd = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: 'HorecaHub',
  alternateName: 'HorecaHub.az',
  url: `${SITE}/`,
  inLanguage: ['az', 'ru', 'en'],
  publisher: { '@id': `${SITE}/#organization` },
}

// crumbs: [[name, path], …]
export function breadcrumbLd(crumbs, lang) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: abs(path, lang),
    })),
  }
}

export function itemListLd(items, lang) {
  if (!items.length) return null
  return {
    '@type': 'ItemList',
    itemListElement: items.map(({ path, name }, i) => ({
      '@type': 'ListItem', position: i + 1, url: abs(path, lang), name,
    })),
  }
}

// Things you can buy. Services, staff and businesses for sale are not
// products, and marking them up as such is against Google's guidelines.
const NOT_PRODUCTS = ['staff', 'consulting', 'software', 'training', 'business_sale',
  'maintenance', 'print_ads', 'construction', 'legal_finance']

const VACANCY_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000

// `listing` is the output of normalizeListing().
export function listingLd(listing, { companyName } = {}) {
  const url = abs(listingPath(listing))

  if (listing.category === 'staff') {
    // JobPosting must name the real employer and must not outlive the job.
    const age = Date.now() - new Date(listing.createdAt).getTime()
    const text = [listing.requirements, listing.description].filter(Boolean).join('\n\n')
    if (listing.listingType !== 'vacancy' || !companyName || !text || !(age < VACANCY_MAX_AGE_MS)) return null
    return {
      '@type': 'JobPosting',
      title: listing.title,
      description: text.replace(/\n/g, '<br>'),
      datePosted: listing.createdAt.slice(0, 10),
      employmentType: { full: 'FULL_TIME', part: 'PART_TIME', both: ['FULL_TIME', 'PART_TIME'] }[listing.workType],
      hiringOrganization: { '@type': 'Organization', name: companyName },
      jobLocation: {
        '@type': 'Place',
        address: { '@type': 'PostalAddress', addressLocality: listing.city, addressCountry: 'AZ' },
      },
      url,
    }
  }

  if (NOT_PRODUCTS.includes(listing.category) || !(listing.price > 0)) return null
  return {
    '@type': 'Product',
    name: listing.title,
    description: listing.description || undefined,
    image: listing.hasOwnImages ? listing.images : undefined,
    offers: {
      '@type': 'Offer',
      url,
      price: listing.price,
      priceCurrency: 'AZN',
      availability: 'https://schema.org/InStock',
      itemCondition: `https://schema.org/${listing.condition === 'Sıfır' ? 'NewCondition' : 'UsedCondition'}`,
      seller: { '@type': 'Organization', name: companyName || listing.seller.name },
    },
  }
}

export function listingBreadcrumbLd(listing, homeLabel, categoryLabel) {
  return breadcrumbLd([
    [homeLabel, '/'],
    ...(categoryLabel ? [[categoryLabel, categoryPath(listing.category)]] : []),
    [listing.title, listingPath(listing)],
  ])
}

export function articleLd({ path, title, description, date, lang }) {
  return {
    '@type': 'Article',
    headline: title,
    description,
    datePublished: date,
    inLanguage: lang,
    image: `${SITE}/og-image.png`,
    mainEntityOfPage: abs(path, lang),
    author: { '@id': `${SITE}/#organization`, '@type': 'Organization', name: 'HorecaHub', url: `${SITE}/` },
    publisher: { '@id': `${SITE}/#organization`, '@type': 'Organization', name: 'HorecaHub', url: `${SITE}/` },
  }
}

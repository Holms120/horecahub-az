import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo'
import {
  Search, ChefHat, Coffee, Thermometer, UtensilsCrossed,
  LayoutGrid, Wine, Users, Truck, ShieldCheck, MessageCircle,
  Target, ArrowRight, Plus, Briefcase, Monitor, GraduationCap,
  Package, Store, ShoppingBasket,
  Shirt, Wrench, Printer, HardHat, Scale,
  Phone, Zap, Lock, GlassWater
} from 'lucide-react'
import { useCategories } from '../hooks/useCategories'
import { catalogLabel } from '../lib/catalogLabel'
import { supabase } from '../supabaseClient'
import { normalizeListing } from '../lib/normalize'
import { sanitizeSearch } from '../lib/search'
import ListingCard from '../components/ListingCard'
import { useAuth } from '../context/AuthContext'
import { useTranslation } from 'react-i18next'
import { getInitialData } from '../lib/initialData'
import { organizationLd, websiteLd } from '../lib/schema'
import { categoryPath, listingPath } from '../lib/urls'

const ICON_MAP = {
  ChefHat, Coffee, Thermometer, UtensilsCrossed,
  LayoutGrid, Wine, Users, Truck, ShieldCheck, Briefcase, Monitor, GraduationCap,
  Package, Store, ShoppingBasket,
  Shirt, Wrench, Printer, HardHat, Scale, GlassWater,
}

const CAT_COLORS = {
  kitchen:          'bg-orange-50 text-orange-600 border-orange-100',
  coffee:           'bg-amber-50 text-amber-700 border-amber-100',
  cold:             'bg-blue-50 text-blue-600 border-blue-100',
  service:          'bg-purple-50 text-purple-600 border-purple-100',
  furniture:        'bg-emerald-50 text-emerald-600 border-emerald-100',
  tableware:        'bg-pink-50 text-pink-600 border-pink-100',
  packaging:        'bg-indigo-50 text-indigo-600 border-indigo-100',
  business_sale:    'bg-teal-50 text-teal-600 border-teal-100',
  food_ingredients: 'bg-lime-50 text-lime-600 border-lime-100',
  hygiene:          'bg-cyan-50 text-cyan-600 border-cyan-100',
  alcohol:          'bg-violet-50 text-violet-600 border-violet-100',
  textile:          'bg-rose-50 text-rose-600 border-rose-100',
  maintenance:      'bg-orange-50 text-orange-600 border-orange-100',
  print_ads:        'bg-indigo-50 text-indigo-600 border-indigo-100',
  construction:     'bg-yellow-50 text-yellow-600 border-yellow-100',
  legal_finance:    'bg-teal-50 text-teal-600 border-teal-100',
  soft_beverages:   'bg-sky-50 text-sky-500 border-sky-100',
}

export default function Home() {
  const { t, i18n } = useTranslation()
  const [query, setQuery]       = useState('')
  const [category, setCategory] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const searchRef = useRef(null)
  const [initial] = useState(() => getInitialData('home'))
  const [listings, setListings] = useState(initial?.listings || [])
  const [viewCounts, setViewCounts] = useState({})
  const [favIds, setFavIds] = useState(() => new Set())
  const [loadingListings, setLoadingListings] = useState(!initial)
  const [stats, setStats] = useState(initial?.stats || { listings: 0, sellers: 0 })
  const { user } = useAuth()
  const navigate = useNavigate()
  const { categories } = useCategories()
  const [activeCategoryIds, setActiveCategoryIds] = useState(initial?.activeCategoryIds || [])
  const [showAllCats, setShowAllCats] = useState(false)

  useEffect(() => {
    supabase
      .from('listings')
      .select('category')
      .eq('status', 'active')
      .then(({ data }) => {
        const unique = [...new Set((data || []).map(l => l.category))]
        setActiveCategoryIds(unique)
      })
  }, [])

  const trustItems = [
    { Icon: ShieldCheck, color: 'bg-green-50 text-green-600', title: t('home.verified'), desc: t('home.verifiedDesc') },
    { Icon: MessageCircle, color: 'bg-blue-50 text-blue-600', title: t('home.direct'), desc: t('home.directDesc') },
    { Icon: Target, color: 'bg-purple-50 text-purple-600', title: t('home.niche'), desc: t('home.nicheDesc') },
  ]

  useEffect(() => {
    async function fetchData() {
      if (!initial) setLoadingListings(true)
      const [latestRes, countRes, sellersRes] = await Promise.all([
        supabase
          .from('listings')
          .select('*, profiles!left(id, full_name, company_name, account_type, logo_url, phone)')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('listings')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'active'),
        supabase
          .from('listings')
          .select('user_id')
          .eq('status', 'active'),
      ])
      setListings((latestRes.data || []).map(normalizeListing))
      const totalListings = countRes.count ?? 0
      const uniqueSellers = new Set((sellersRes.data || []).map(r => r.user_id)).size
      setStats({ listings: totalListings, sellers: uniqueSellers })
      setLoadingListings(false)
    }
    fetchData()
  }, [i18n.language])

  // Batch view counts + favorites for the featured cards (avoids N+1).
  useEffect(() => {
    if (!listings.length) { setViewCounts({}); setFavIds(new Set()); return }
    const ids = listings.map(l => l.id)
    let ignore = false
    ;(async () => {
      const [vRes, fRes] = await Promise.all([
        supabase.from('listing_views').select('listing_id').in('listing_id', ids),
        user
          ? supabase.from('favorites').select('listing_id').eq('user_id', user.id).in('listing_id', ids)
          : Promise.resolve({ data: [] }),
      ])
      if (ignore) return
      const vc = {}
      ;(vRes.data || []).forEach(v => { vc[v.listing_id] = (vc[v.listing_id] || 0) + 1 })
      setViewCounts(vc)
      setFavIds(new Set((fRes.data || []).map(f => f.listing_id)))
    })()
    return () => { ignore = true }
  }, [listings, user])

  useEffect(() => {
    if (!query.length) { setSuggestions([]); setShowSuggestions(false); return }
    const timer = setTimeout(async () => {
      const term = sanitizeSearch(query)
      if (!term) { setSuggestions([]); setShowSuggestions(false); return }
      const { data } = await supabase
        .from('listings')
        .select('id, title, keywords')
        .eq('status', 'active')
        .or(`title.ilike.%${term}%,keywords.ilike.%${term}%`)
        .limit(6)
      setSuggestions(data || [])
      setShowSuggestions(true)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    function onClickOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  function handleSuggestionClick(suggestion) {
    setShowSuggestions(false)
    navigate(listingPath(suggestion))
  }

  function handleSearch(e) {
    e.preventDefault()
    if (category && !query) { navigate(categoryPath(category)); return }
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (category) params.set('category', category)
    navigate(`/listings?${params.toString()}`)
  }

  return (
    <div>
      <Seo
        path="/"
        title={`HorecaHub — ${t('hero.title')}`}
        description={t('home.metaDesc')}
        jsonLd={[organizationLd, websiteLd]}
      />
      {/* ── HERO ── */}
      <section className="bg-gradient-to-br from-navy to-blue-700 text-white py-16 md:py-24">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <p className="text-blue-200 text-xs font-semibold tracking-widest uppercase mb-3">
            {t('hero.badge')}
          </p>
          <h1 className="text-3xl md:text-5xl font-bold leading-tight mb-4">
            {t('hero.title')}
          </h1>
          <p className="text-blue-100 text-base md:text-lg mb-10 max-w-xl mx-auto">
            {t('hero.subtitle')}
          </p>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="bg-white rounded-2xl shadow-xl p-2 flex flex-row gap-2 max-w-2xl mx-auto">
            <select
              aria-label={t('hero.allCategories')}
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="sm:w-44 flex-shrink-0 px-3 py-2.5 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
            >
              <option value="">{t('hero.allCategories')}</option>
              {categories.filter(c => !['staff', 'suppliers'].includes(c.id) && activeCategoryIds.includes(c.id)).map(c => (
                <option key={c.id} value={c.id}>{catalogLabel(c, 'cat')}</option>
              ))}
            </select>
            <div className="flex flex-1 gap-2">
              <div className="relative flex-1" ref={searchRef}>
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder={t('hero.searchPlaceholder')}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onKeyDown={e => e.key === 'Escape' && setShowSuggestions(false)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm text-gray-800 rounded-xl border border-gray-200 focus:outline-none focus:border-blue-500 bg-gray-50"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                    {suggestions.map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onMouseDown={e => { e.preventDefault(); handleSuggestionClick(s) }}
                        className="w-full px-4 py-2.5 text-left text-sm text-gray-800 hover:bg-blue-50 hover:text-blue-700 border-b border-gray-100 last:border-0"
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                aria-label={t('hero.searchBtn')}
                className="px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <Search size={16} />
                <span className="hidden sm:inline">{t('hero.searchBtn')}</span>
              </button>
            </div>
          </form>

          {/* Stats */}
          <div className="flex items-center justify-center gap-8 mt-8 text-sm text-blue-200">
            <span><strong className="text-white text-lg">{stats.listings}</strong> {t('hero.listings')}</span>
            <span className="w-px h-4 bg-blue-500" />
            <span><strong className="text-white text-lg">{stats.sellers}</strong> {t('hero.sellers')}</span>
            <span className="w-px h-4 bg-blue-500" />
            <span><strong className="text-white text-lg">{categories.length}</strong> {t('hero.categories')}</span>
          </div>
        </div>
      </section>

      {/* ── LATEST LISTINGS ── */}
      <section className="py-14 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl md:text-2xl font-bold text-navy">{t('home.latestListings')}</h2>
            <Link
              to="/listings"
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1 font-medium"
            >
              {t('home.viewAll')} <ArrowRight size={15} />
            </Link>
          </div>

          {loadingListings ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : listings.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
              <div className="text-5xl mb-4">📦</div>
              <p className="text-gray-600 font-medium mb-2">{t('home.noListings')}</p>
              <p className="text-gray-400 text-sm mb-6">{t('home.beFirst')}</p>
              <button
                onClick={() => navigate('/sell')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
              >
                <Plus size={16} />
                {t('home.postListing')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {listings.map((listing, i) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  viewCount={viewCounts[listing.id] || 0}
                  favorited={user ? favIds.has(listing.id) : false}
                  priority={i < 2}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── categories ── */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl md:text-2xl font-bold text-navy">{t('home.categoriesTitle')}</h2>
            <button
              onClick={() => setShowAllCats(v => !v)}
              className="text-blue-600 text-sm font-semibold hover:underline"
            >
              {showAllCats ? t('home.showLess') + ' ←' : t('home.viewAll') + ' →'}
            </button>
          </div>
          {(() => {
            const filtered = categories
            const visibleCategories = showAllCats ? filtered : filtered.slice(0, 9)
            return (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
            {visibleCategories.map((cat) => {
              const Icon = ICON_MAP[cat.icon]
              const color = CAT_COLORS[cat.id] || 'bg-gray-50 text-gray-600 border-gray-100'
              return (
                <Link
                  key={cat.id}
                  to={categoryPath(cat.id)}
                  className={`flex flex-col items-center gap-1 sm:gap-2 p-3 sm:p-4 rounded-xl border hover:border-blue-400 hover:shadow-sm transition-all duration-150 ${color}`}
                >
                  {Icon && (
                    <div className="w-6 h-6 flex-shrink-0 flex items-center justify-center">
                      <Icon className="w-full h-full" />
                    </div>
                  )}
                  <p className="text-[10px] sm:text-xs text-center text-gray-600 mt-1 leading-tight line-clamp-2">{catalogLabel(cat, 'cat')}</p>
                </Link>
              )
            })}
          </div>
            )
          })()}
        </div>
      </section>

      {/* ── MINI TRUST INDICATORS ── */}
      <section className="py-6 bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { Icon: ShieldCheck, color: 'text-green-600', title: t('home.trust1_title'), desc: t('home.trust1_desc') },
              { Icon: Phone,       color: 'text-blue-600',  title: t('home.trust2_title'), desc: t('home.trust2_desc') },
              { Icon: Zap,         color: 'text-yellow-500',title: t('home.trust3_title'), desc: t('home.trust3_desc') },
              { Icon: Lock,        color: 'text-purple-600',title: t('home.trust4_title'), desc: t('home.trust4_desc') },
            ].map(({ Icon, color, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <Icon size={20} className={`flex-shrink-0 mt-0.5 ${color}`} />
                <div>
                  <p className="text-sm font-semibold text-navy">{title}</p>
                  <p className="text-xs text-gray-500 leading-snug">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TRUST SECTION ── */}
      <section id="how" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 mb-2">{t('home.whyTitle')}</p>
            <h2 className="text-2xl md:text-3xl font-bold text-navy">{t('home.whySubtitle')}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {trustItems.map(({ Icon, color, title, desc }) => (
              <div key={title} className="bg-white rounded-2xl border border-gray-200 p-8 text-center hover:shadow-md transition-shadow">
                <div className={`inline-flex p-4 rounded-2xl mb-5 ${color}`}>
                  <Icon size={28} />
                </div>
                <h3 className="text-lg font-bold text-navy mb-3">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  )
}

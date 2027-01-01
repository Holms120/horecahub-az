import { useState, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import Seo, { metaText } from '../components/Seo'
import {
  MapPin, Clock, Heart, Share2, ShieldCheck,
  ChevronLeft, Phone, ArrowRight,
  Pencil, Trash2, Eye, MessageCircle, MessageSquare
} from 'lucide-react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { normalizeListing } from '../lib/normalize'
import ListingCard from '../components/ListingCard'
import ListingChat from '../components/ListingChat'
import { useTranslation } from 'react-i18next'
import { getInitialData } from '../lib/initialData'
import { fetchListingByParam } from '../lib/listingQuery'
import { listingBreadcrumbLd, listingLd } from '../lib/schema'
import { SITE, categoryPath, listingPath } from '../lib/urls'
import { formatPhone, telHref, whatsappHref } from '../lib/phone'
import { useRelativeTime } from '../hooks/useRelativeTime'
import { useCategories } from '../hooks/useCategories'
import { catalogLabel } from '../lib/catalogLabel'
import Photo from '../components/Photo'

function linkifyText(text) {
  if (!text) return null
  const parts = text.split(/(https?:\/\/[^\s]+)/g)
  return parts.map((part, i) =>
    i % 2 === 1
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">{part}</a>
      : part
  )
}

const SELECT = '*, profiles!left(id, full_name, company_name, account_type, logo_url)'

export default function ListingDetail() {
  const { t }        = useTranslation()
  const { id: param } = useParams()   // <slug>-<short id>, or a full UUID in old links
  const navigate     = useNavigate()
  const { user, profile } = useAuth()
  const { catById, subById } = useCategories()

  const [initial] = useState(() => getInitialData(`listing:${param}`))
  const [listing, setListing]     = useState(initial?.listing || null)
  const [similar, setSimilar]     = useState(initial?.similar || [])
  const [loading, setLoading]     = useState(!initial)
  const id = listing?.id
  const [notFound, setNotFound]   = useState(false)
  const [missing, setMissing]     = useState(false)
  const [activeImg, setActiveImg]     = useState(0)
  const [isFavorited, setIsFavorited] = useState(false)
  const [favLoading, setFavLoading]   = useState(false)

  // View count
  const [viewCount, setViewCount] = useState(0)

  // Phone reveal
  const [phoneRevealed, setPhoneRevealed] = useState(false)
  const [sellerPhone, setSellerPhone]     = useState('')
  const [phoneFetching, setPhoneFetching] = useState(false)
  // The server never sends the number, so the first render has none yet.
  const [phoneLoaded, setPhoneLoaded]     = useState(false)
  const loggedContact = useRef(null)

  const [copied, setCopied] = useState(false)

  // Bump to open the inline chat from the mobile sticky bar
  const [chatSignal, setChatSignal] = useState(0)

  const timeDisplay = useRelativeTime(listing?.createdAt)

  useEffect(() => {
    let ignore = false
    async function load() {
      if (getInitialData(`listing:${param}`) === null) setLoading(true)
      setNotFound(false)
      setActiveImg(0)
      setPhoneRevealed(false)
      setPhoneLoaded(false)
      const { row: data, missing: isMissing } = await fetchListingByParam(param, SELECT)
      if (ignore) return

      if (!data) {
        // `missing` is only set when the row is known not to exist: a network
        // error must not mark a live listing as noindex.
        setNotFound(true)
        setMissing(!!isMissing)
        setLoading(false)
        return
      }

      const normalized = normalizeListing(data)
      setListing(normalized)
      // Phones are not readable from profiles (migration 021); the RPC
      // returns them only for sellers, the user themselves and admins.
      if (normalized.userId) {
        supabase.rpc('get_contact_phones', { p_user_id: normalized.userId })
          .then(({ data: ph }) => { setSellerPhone(ph?.[0]?.phone || ''); setPhoneLoaded(true) })
      } else {
        setPhoneLoaded(true)
      }

      const { data: simData } = await supabase
        .from('listings')
        .select(SELECT)
        .eq('category', data.category)
        .eq('status', 'active')
        .neq('id', data.id)
        .limit(4)
      if (ignore) return

      setSimilar((simData || []).map(normalizeListing))
      setLoading(false)
    }
    load()
    return () => { ignore = true }
  }, [param])


  // Track view
  useEffect(() => {
    if (!id) return
    supabase.from("listing_views").insert({ listing_id: id }).then(() => {})
  }, [id])
  // Fetch view count
  useEffect(() => {
    if (!id) return
    supabase
      .from('listing_views')
      .select('*', { count: 'exact', head: true })
      .eq('listing_id', id)
      .then(({ count }) => setViewCount(count || 0))
  }, [id])

  // Fetch favorite status
  useEffect(() => {
    if (!user || !id) return
    supabase.from('favorites').select('id')
      .eq('user_id', user.id).eq('listing_id', id).maybeSingle()
      .then(({ data }) => setIsFavorited(!!data))
  }, [user, id])

  async function toggleFavorite() {
    if (!user) { navigate('/login', { state: { from: `/listings/${param}` } }); return }
    setFavLoading(true)
    if (isFavorited) {
      await supabase.from('favorites').delete().eq('user_id', user.id).eq('listing_id', id)
      setIsFavorited(false)
    } else {
      await supabase.from('favorites').insert({ user_id: user.id, listing_id: id })
      setIsFavorited(true)
    }
    setFavLoading(false)
  }

  async function handleShare() {
    const url = window.location.href
    const title = listing?.title || 'HorecaHub.az'
    if (navigator.share) {
      await navigator.share({ title, url })
    } else {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  // One contact per visitor and listing view, whichever button they used. The
  // owner's and admins' own clicks would only blur the numbers.
  function logContact() {
    if (loggedContact.current === id || profile?.is_admin || (user && user.id === listing?.userId)) return
    loggedContact.current = id
    supabase.from('phone_clicks').insert({ listing_id: id, user_id: user?.id || null }).then(() => {})
  }

  async function revealPhone() {
    if (phoneRevealed) return
    setPhoneFetching(true)
    if (!sellerPhone && listing?.userId) {
      const { data } = await supabase.rpc('get_contact_phones', { p_user_id: listing.userId })
      setSellerPhone(data?.[0]?.phone || '')
    }
    logContact()
    setPhoneRevealed(true)
    setPhoneFetching(false)
  }

  async function handleDelete() {
    if (!window.confirm(t('listingDetail.deleteConfirm'))) return
    const { error } = await supabase
      .from('listings')
      .update({ status: 'deleted' })
      .eq('id', listing.id)
      .eq('user_id', user.id)
    if (!error) navigate('/listings')
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (notFound || !listing) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        {missing && <Seo path={`/listings/${param}`} title={`${t('listingDetail.notFound')} — HorecaHub`} noindex />}
        <div className="text-6xl mb-4">😕</div>
        <h2 className="text-xl font-bold text-navy mb-2">{t('listingDetail.notFound')}</h2>
        <p className="text-gray-500 mb-6">{t('listingDetail.notFoundDesc')}</p>
        <Link to="/listings" className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700">
          {t('listingDetail.backToListings')}
        </Link>
      </div>
    )
  }

  const { title, price, condition, city, images, description, seller, categoryLabel, subcategoryLabel, otherDescription, paymentType, userId } = listing
  const catLabel    = catalogLabel(catById[listing.category], 'cat', listing.category)
  const subcatLabel = catalogLabel(subById[listing.subcategory], 'subcat', listing.subcategory)
  const displayPrice = listing.category === 'staff'
    ? `₼${price.toLocaleString('az-AZ')}${t('listingDetail.perMonth')}`
    : `₼${price.toLocaleString('az-AZ')}`
  const isOwner      = !!(user && userId && user.id === userId)
  const ptArr        = Array.isArray(paymentType) ? paymentType : (paymentType ? [paymentType] : ['cash'])
  const PAYMENT_LABELS = { cash: t('filter.cash'), credit: t('filter.credit'), order: t('filter.order') }
  const PAYMENT_BADGE  = { cash: 'bg-blue-50 text-blue-700', credit: 'bg-amber-50 text-amber-700', order: 'bg-purple-50 text-purple-700' }

  const EXP_MAP = {
    less_1:   t('listingDetail.exp1'),
    '1_2':    t('listingDetail.exp2'),
    '3_5':    t('listingDetail.exp3'),
    '5_10':   t('listingDetail.exp4'),
    '10_plus':t('listingDetail.exp5'),
  }
  const WORK_MAP = {
    full: t('listingDetail.fullTime'),
    part: t('listingDetail.partTime'),
    both: t('listingDetail.both'),
  }

  const waHref = whatsappHref(sellerPhone, t('listingDetail.whatsappText', {
    title: listing.title || subcatLabel || catLabel,
    url: SITE + listingPath(listing),
  }))

  // Inactive for the moment it takes the number to arrive; gone if the seller
  // has none.
  function whatsappButton(layout, iconSize) {
    if (isOwner || (phoneLoaded && !waHref)) return null
    return (
      <a href={waHref} target="_blank" rel="noopener noreferrer"
        onClick={logContact} aria-disabled={!waHref}
        className={`${layout} bg-green-700 text-white font-bold rounded-xl hover:bg-green-800 transition-colors flex items-center justify-center ${waHref ? '' : 'pointer-events-none'}`}>
        <MessageCircle size={iconSize} /> WhatsApp
      </a>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <Seo
        path={listingPath(listing)}
        title={`${listing.title || 'Elan'}${listing.price ? ` — ₼${listing.price}` : ''} | HorecaHub`}
        description={metaText(listing.description) || [listing.title, catLabel, city].filter(Boolean).join(', ')}
        image={listing.hasOwnImages ? listing.images[0] : undefined}
        type="product"
        jsonLd={[
          listingBreadcrumbLd(listing, t('home.breadcrumb'), catLabel),
          listingLd(listing, { companyName: seller.companyName }),
        ]}
      />
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 hover:text-navy transition-colors">
          <ChevronLeft size={16} /> {t('listingDetail.back')}
        </button>
        <span>/</span>
        <Link to="/listings" className="hover:text-navy whitespace-nowrap">{t('listingDetail.allListings')}</Link>
        <span>/</span>
        {catLabel && (
          <>
            <Link to={categoryPath(listing.category)} className="hover:text-navy whitespace-nowrap">{catLabel}</Link>
            <span>/</span>
          </>
        )}
        <span className="text-navy font-medium truncate max-w-xs">{title}</span>
      </div>

      {/* Owner actions */}
      {isOwner && (
        <div className="flex gap-3 mb-6">
          <button
            onClick={() => navigate(`/listings/${id}/edit`)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 text-navy text-sm font-semibold rounded-xl hover:bg-gray-50 transition-colors"
          >
            <Pencil size={15} /> {t('listingDetail.edit')}
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 text-sm font-semibold rounded-xl hover:bg-red-50 transition-colors"
          >
            <Trash2 size={15} /> {t('listingDetail.delete')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
        {/* Gallery */}
        <div>
          <div className="aspect-square rounded-2xl overflow-hidden bg-gray-100 mb-3">
            <Photo src={images[activeImg] || images[0]} alt={title}
              widths={[640, 1200]} sizes="(min-width: 1024px) 600px, 100vw"
              width="800" height="800" fetchPriority="high"
              className="w-full h-full object-cover" />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button key={i} onClick={() => setActiveImg(i)} aria-label={`${title} ${i + 1}`}
                  className={`flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 transition-colors ${
                    activeImg === i ? 'border-blue-600' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                  <Photo src={src} widths={[128]} sizes="80px" alt="" loading="lazy" decoding="async" width="80" height="80" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          <div className="flex items-start justify-between mb-3">
            {listing.category !== 'staff' && (
              <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                condition === 'Yeni' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
              }`}>
                {condition}
              </span>
            )}
            {listing.category === 'staff' && <span />}
            <div className="flex items-center gap-2">
              <button onClick={toggleFavorite} disabled={favLoading} aria-label={t('listingCard.addToFavorites')}
                className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50">
                <Heart size={18} className={isFavorited ? 'fill-red-500 text-red-500' : 'text-gray-500'} />
              </button>
              <div className="relative">
                <button onClick={handleShare} aria-label={t('listingDetail.share')}
                  className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  <Share2 size={18} className="text-gray-500" />
                </button>
                {copied && (
                  <div className="absolute right-0 top-full mt-1.5 whitespace-nowrap bg-gray-900 text-white text-xs font-medium px-3 py-1.5 rounded-lg shadow-lg pointer-events-none">
                    {t('common.linkCopied')}
                  </div>
                )}
              </div>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-navy mb-3 leading-snug">
            {['staff', 'consulting', 'software', 'training'].includes(listing.category) && listing.subcategory
              ? (subcatLabel || title)
              : title}
          </h1>
          <div className="flex items-center gap-3 mb-4">
            <p className="text-3xl font-bold text-blue-600">{displayPrice}</p>
            {listing.category !== 'staff' && ptArr.map(pt => (
              <span key={pt} className={`text-sm font-semibold px-3 py-1 rounded-full ${PAYMENT_BADGE[pt] || PAYMENT_BADGE.cash}`}>
                {PAYMENT_LABELS[pt] || pt}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-4 text-sm text-gray-500 mb-6 pb-6 border-b border-gray-100 flex-wrap">
            <span className="flex items-center gap-1.5"><MapPin size={14} />{city}</span>
            <span className="flex items-center gap-1.5"><Clock size={14} />{timeDisplay}</span>
            <span className="flex items-center gap-1.5"><Eye size={14} />{viewCount}</span>
            <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs font-medium">{catLabel || categoryLabel}</span>
            {subcategoryLabel && (
              <span className="text-gray-600 bg-gray-100 px-2 py-0.5 rounded text-xs font-medium">{subcatLabel || subcategoryLabel}</span>
            )}
            {subcategoryLabel && otherDescription && (
              <span className="text-gray-400 text-xs">— {otherDescription}</span>
            )}
          </div>

          {/* CTAs */}
          <div className="flex flex-col gap-3 mb-6">
            {whatsappButton('w-full py-3.5 gap-2', 18)}

            {/* Phone reveal / action buttons */}
            {!phoneRevealed ? (
              <button
                onClick={revealPhone}
                disabled={phoneFetching}
                className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
              >
                <Phone size={18} />
                {phoneFetching
                  ? t('listingDetail.loading')
                  : (listing.category === 'staff' && listing.listingType === 'vacancy' ? t('listingDetail.apply') : t('listingDetail.contact'))}
              </button>
            ) : (
              <div className="space-y-2">
                <div className="w-full py-2.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-center gap-2">
                  <Phone size={15} className="text-gray-500" />
                  <span className="font-bold text-navy">{formatPhone(sellerPhone) || t('listingDetail.noPhone')}</span>
                </div>
                {sellerPhone && (
                  <a
                    href={telHref(sellerPhone)}
                    className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <Phone size={16} />
                    {t('common.callBtn')}
                  </a>
                )}
              </div>
            )}

            {/* Chat with seller */}
            {!isOwner && (
              <div id="listing-chat">
                <ListingChat listingId={listing.id} sellerId={userId || seller?.id} openSignal={chatSignal} />
              </div>
            )}
          </div>

          {/* Seller card — hidden for CV listings */}
          {!(listing.category === 'staff' && listing.listingType === 'cv') && (
          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-200">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-lg overflow-hidden flex-shrink-0">
                {seller.logoUrl
                  ? <img src={seller.logoUrl} alt={seller.name} className="w-full h-full object-cover" />
                  : seller.name.charAt(0).toUpperCase()
                }
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-navy">{seller.name}</span>
                  {seller.isVerified && (
                    <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full font-semibold">
                      <ShieldCheck size={11} /> {t('listingDetail.verified')}
                    </span>
                  )}
                </div>
                {seller.memberSince && (
                  <p className="text-sm text-gray-500 mt-0.5">{seller.memberSince}{t('listingDetail.memberSince')}</p>
                )}
              </div>
            </div>
            {seller.id && (
              <Link to={`/profile/${seller.id}`}
                className="block w-full py-2.5 text-center border border-gray-200 rounded-xl text-sm font-medium text-navy hover:bg-white transition-colors">
                {t('listingDetail.viewProfile')}
              </Link>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Description */}
      {listing.category !== 'staff' && description && (
        <div className="mb-14 max-w-3xl">
          <h2 className="text-lg font-bold text-navy mb-4">{t('listingDetail.description')}</h2>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">{linkifyText(description)}</p>
        </div>
      )}

      {/* Staff-specific layout */}
      {listing.category === 'staff' && (
        <div className="mb-14 max-w-3xl space-y-6">
          {listing.listingType === 'cv' ? (
            <>
              {listing.bio && (
                <div>
                  <h2 className="text-lg font-bold text-navy mb-3">{t('listingDetail.about')}</h2>
                  <p className="text-gray-600 leading-relaxed">{listing.bio}</p>
                </div>
              )}
              {listing.skills.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold text-navy mb-3">{t('listingDetail.skills')}</h2>
                  <div className="flex flex-wrap gap-2">
                    {listing.skills.map(s => (
                      <span key={s} className="bg-blue-100 text-blue-700 text-sm font-medium px-3 py-1 rounded-full">{s}</span>
                    ))}
                  </div>
                </div>
              )}
              {(listing.experienceYears || listing.workType) && (
                <div className="grid grid-cols-2 gap-4">
                  {listing.experienceYears && (
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <p className="text-xs text-gray-500 mb-1">{t('listingDetail.experience')}</p>
                      <p className="text-sm font-semibold text-navy">
                        {EXP_MAP[listing.experienceYears] || listing.experienceYears}
                      </p>
                    </div>
                  )}
                  {listing.workType && (
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <p className="text-xs text-gray-500 mb-1">{t('listingDetail.workType')}</p>
                      <p className="text-sm font-semibold text-navy">
                        {WORK_MAP[listing.workType] || listing.workType}
                      </p>
                    </div>
                  )}
                </div>
              )}
              {listing.certifications && (
                <div>
                  <h2 className="text-lg font-bold text-navy mb-2">{t('listingDetail.certifications')}</h2>
                  <p className="text-gray-600 text-sm">{listing.certifications}</p>
                </div>
              )}
            </>
          ) : (
            <>
              {listing.requirements && (
                <div>
                  <h2 className="text-lg font-bold text-navy mb-3">{t('listingDetail.requirements')}</h2>
                  <p className="text-gray-600 leading-relaxed whitespace-pre-line">{listing.requirements}</p>
                </div>
              )}
              {(listing.experienceYears || listing.workType) && (
                <div className="grid grid-cols-2 gap-4">
                  {listing.experienceYears && (
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <p className="text-xs text-gray-500 mb-1">{t('listingDetail.requiredExp')}</p>
                      <p className="text-sm font-semibold text-navy">
                        {EXP_MAP[listing.experienceYears] || listing.experienceYears}
                      </p>
                    </div>
                  )}
                  {listing.workType && (
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                      <p className="text-xs text-gray-500 mb-1">{t('listingDetail.workType')}</p>
                      <p className="text-sm font-semibold text-navy">
                        {WORK_MAP[listing.workType] || listing.workType}
                      </p>
                    </div>
                  )}
                </div>
              )}
              {description && (
                <div>
                  <h2 className="text-lg font-bold text-navy mb-3">{t('listingDetail.additionalInfo')}</h2>
                  <p className="text-gray-600 leading-relaxed whitespace-pre-line">{linkifyText(description)}</p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Similar */}
      {similar.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-navy">{t('listingDetail.similarListings')}</h2>
            <Link to={categoryPath(listing.category)}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
              {t('listingDetail.viewAll')} <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {similar.map(l => <ListingCard key={l.id} listing={l} />)}
          </div>
        </div>
      )}

      {/* Mobile sticky bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:hidden bg-white border-t border-gray-200 px-4 py-3 z-40 shadow-lg">
        <div className="flex gap-3">
          {!isOwner && (
            <button
              onClick={() => {
                setChatSignal(s => s + 1)
                document.getElementById('listing-chat')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}
              aria-label={t('listingDetail.sendMessage')}
              className="flex-shrink-0 px-3.5 py-3 border-2 border-blue-600 text-blue-600 rounded-xl hover:bg-blue-50">
              <MessageSquare size={18} />
            </button>
          )}
          {whatsappButton('flex-1 py-3 gap-1.5 text-sm', 15)}
          {!phoneRevealed ? (
            <button onClick={revealPhone} disabled={phoneFetching}
              className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 disabled:opacity-70 flex items-center justify-center gap-1.5">
              <Phone size={15} />
              {phoneFetching ? '...' : t('listingDetail.mobileContact')}
            </button>
          ) : (
            <a href={telHref(sellerPhone)}
              className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 flex items-center justify-center gap-1.5">
              <Phone size={15} />
              {t('common.callBtn')}
            </a>
          )}
        </div>
      </div>
      <div className="h-20 lg:hidden" />
    </div>
  )
}

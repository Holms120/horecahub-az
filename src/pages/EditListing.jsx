import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ChevronLeft, Check, Upload, X, AlertCircle, ImageOff,
  CheckCircle2, Loader2,
  ChefHat, Coffee, Thermometer, UtensilsCrossed,
  LayoutGrid, Wine, Users, Truck, ShoppingBasket,
  Shirt, Wrench, Printer, HardHat, Scale, GlassWater
} from 'lucide-react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../context/AuthContext'
import { CITIES } from '../data/mockData'
import { useCategories } from '../hooks/useCategories'
import { catalogLabel } from '../lib/catalogLabel'
import { useTranslation } from 'react-i18next'
import { shrinkImage, MAX_PHOTO_MB } from '../lib/shrinkImage'

const ICON_MAP = { ChefHat, Coffee, Thermometer, UtensilsCrossed, LayoutGrid, Wine, Users, Truck, ShoppingBasket, Shirt, Wrench, Printer, HardHat, Scale, GlassWater }

const NO_CONDITION_categories = [
  'food_ingredients', 'hygiene', 'alcohol', 'soft_beverages', 'packaging', 'textile',
  'print_ads', 'legal_finance', 'consulting', 'software', 'training', 'staff',
  'maintenance', 'construction', 'suppliers', 'business_sale',
]

const MAX_FILES     = 5
const ALLOWED       = ['jpg', 'jpeg', 'png', 'webp']
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const strip       = v => (v || '').replace(/<[^>]*>/g, '').trim()

const EMPTY_FORM = {
  category: '', subcategory: '', otherDescription: '', title: '', description: '', keywords: '',
  condition: 'Yeni', city: '', price: '', paymentTypes: ['cash'],
}

export default function EditListing() {
  const { t }                       = useTranslation()
  const { id }                      = useParams()
  const { user, profile, loading: authLoading } = useAuth()
  const navigate                    = useNavigate()

  const isAdmin = !!profile?.is_admin
  // When an admin edits someone else's listing (moderation flow), the
  // ownership guard and the user_id-scoped update are relaxed. RLS still
  // gates the write via the listings_update_admin policy.
  const [editingAsAdmin, setEditingAsAdmin] = useState(false)

  const PAYMENT_OPTS = [
    { value: 'cash',   label: t('addListing.cash') },
    { value: 'credit', label: t('addListing.credit') },
    { value: 'order',  label: t('addListing.order') },
  ]

  const { categories, subcategories } = useCategories()
  const [form, setForm]             = useState(EMPTY_FORM)
  const [existingImages, setExistingImages] = useState([])
  const [newFiles, setNewFiles]     = useState([])
  const [newPreviews, setNewPreviews] = useState([])
  const [imageError, setImageError] = useState('')

  const [pageLoading, setPageLoading] = useState(true)
  const [saving, setSaving]         = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saved, setSaved]           = useState(false)
  const [saveError, setSaveError]   = useState('')

  const totalImages = existingImages.length + newFiles.length

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  // Placeholder examples come from the shared i18n `ph.<key>` namespace;
  // t() returns the key unchanged when missing, which flags "no example".
  function phLookup(key) {
    if (!key) return null
    const titleKey = `ph.${key}.title`
    const title = t(titleKey)
    if (title === titleKey) return null
    return { title, desc: t(`ph.${key}.desc`) }
  }
  const placeholder =
    phLookup(form.subcategory) ||
    phLookup(form.category) ||
    { title: t('addListing.titlePlaceholderDefault'), desc: t('addListing.descPlaceholder') }

  useEffect(() => {
    if (NO_CONDITION_categories.includes(form.category)) {
      setForm(f => ({ ...f, condition: 'Yeni' }))
    }
  }, [form.category])

  // Fetch listing and verify ownership
  useEffect(() => {
    if (authLoading) return
    if (!user) { navigate('/login', { state: { from: `/listings/${id}/edit` } }); return }

    async function load() {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('id', id)
        .single()

      if (error || !data) { navigate('/listings'); return }
      const ownListing = data.user_id === user.id
      if (!ownListing && !isAdmin) { navigate(`/listings/${id}`); return }
      setEditingAsAdmin(!ownListing && isAdmin)

      setForm({
        category:    data.category    || '',
        subcategory:      data.subcategory      || '',
        otherDescription: data.other_description || '',
        title:       data.title       || '',
        description: data.description || '',
        keywords:    data.keywords    || '',
        condition:   data.condition === 'new' ? 'Yeni' : 'İşlənmiş',
        city:        data.city        || '',
        price:       data.price != null ? String(data.price) : '',
        paymentTypes: Array.isArray(data.payment_type) ? data.payment_type : (data.payment_type ? [data.payment_type] : ['cash']),
      })
      setExistingImages(Array.isArray(data.images) ? data.images : [])
      setPageLoading(false)
    }
    load()
  }, [user, authLoading, id, navigate])

  function removeExisting(url) {
    setExistingImages(imgs => imgs.filter(u => u !== url))
  }

  function handleFileChange(e) {
    const slots    = MAX_FILES - totalImages
    if (slots <= 0) return
    const incoming = Array.from(e.target.files)
    let firstError = ''
    const valid    = []

    for (const file of incoming) {
      if (valid.length >= slots) break
      const ext = file.name.split('.').pop().toLowerCase()
      if (!ALLOWED_TYPES.includes(file.type) || !ALLOWED.includes(ext)) {
        firstError = t('addListing.errFormat')
        continue
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        firstError = t('addListing.errSize')
        continue
      }
      valid.push(file)
    }

    setImageError(firstError)
    if (!valid.length) return

    const combined = [...newFiles, ...valid]
    newPreviews.forEach(u => URL.revokeObjectURL(u))
    setNewFiles(combined)
    setNewPreviews(combined.map(f => URL.createObjectURL(f)))
    e.target.value = ''
  }

  function removeNew(i) {
    URL.revokeObjectURL(newPreviews[i])
    setNewFiles(f => f.filter((_, idx) => idx !== i))
    setNewPreviews(p => p.filter((_, idx) => idx !== i))
    if (imageError) setImageError('')
  }

  async function handleSave(e) {
    e.preventDefault()
    const fe = {}
    if (!form.category)                                                       fe.category       = t('addListing.selectCategory')
    if (subcategories[form.category]?.length > 0 && !form.subcategory)       fe.subcategory    = t('addListing.subcategory').replace(' *','')
    if (strip(form.title).length < 5)                                         fe.title          = t('addListing.errTitle')
    if (!form.city)                                                            fe.city           = t('addListing.errCity')
    if (Number(form.price) < 1)                                               fe.price          = form.category === 'staff' ? t('addListing.errSalary') : t('addListing.errPrice')
    setFieldErrors(fe)
    if (Object.keys(fe).length > 0) {
      setSaveError(Object.values(fe)[0])
      return
    }

    setSaving(true)
    setSaveError('')
    setFieldErrors({})

    // Upload new files
    const newUrls = []
    for (const original of newFiles) {
      const file     = await shrinkImage(original)
      const ext      = file.name.split('.').pop().toLowerCase()
      const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { error: uploadErr } = await supabase.storage
        .from('listings')
        .upload(fileName, file, { contentType: file.type })
      // Stop instead of silently saving the listing without the photo.
      if (uploadErr) {
        setSaveError(t('addListing.uploadError'))
        setSaving(false)
        return
      }
      newUrls.push(supabase.storage.from('listings').getPublicUrl(fileName).data.publicUrl)
    }

    let query = supabase
      .from('listings')
      .update({
        title:        strip(form.title),
        description:  strip(form.description),
        keywords:     form.keywords.trim() || null,
        category:          form.category,
        subcategory:       form.subcategory || null,
        other_description: form.subcategory?.endsWith('_other') && form.otherDescription ? strip(form.otherDescription) : null,
        condition:    form.condition === 'Yeni' ? 'new' : 'used',
        city:         form.city,
        price:        Number(form.price),
        payment_type: form.paymentTypes,
        images:       [...existingImages, ...newUrls],
      })
      .eq('id', id)
    // Owners are scoped to their own row; admins editing another user's
    // listing rely on the listings_update_admin RLS policy instead.
    if (!editingAsAdmin) query = query.eq('user_id', user.id)
    const { error } = await query

    if (error) {
      setSaveError(error.message)
      setSaving(false)
    } else {
      setSaved(true)
      setTimeout(() => navigate(editingAsAdmin ? '/admin' : `/listings/${id}`), 1800)
    }
  }

  // ── Loading states ────────────────────────────────────────────
  if (authLoading || pageLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (saved) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 size={36} className="text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-navy mb-3">{t('editListing.updated')}</h2>
        <p className="text-gray-500">
          {editingAsAdmin ? t('editListing.adminRedirecting') : t('editListing.redirecting')}
        </p>
      </div>
    )
  }

  const backTo = editingAsAdmin ? '/admin' : `/listings/${id}`

  // ── Main form ─────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-navy mb-8 transition-colors"
      >
        <ChevronLeft size={16} /> {editingAsAdmin ? t('editListing.backToModeration') : t('listingDetail.back')}
      </Link>

      <h1 className={`text-2xl font-bold text-navy ${editingAsAdmin ? 'mb-2' : 'mb-8'}`}>{t('editListing.title')}</h1>

      {editingAsAdmin && (
        <div className="flex items-start gap-2.5 p-4 mb-6 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <span>{t('editListing.adminBanner')}</span>
        </div>
      )}

      {saveError && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 mb-6">
          <AlertCircle size={16} className="flex-shrink-0" />
          {saveError}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">

        {/* ── Kateqoriya ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-navy mb-4">{t('filter.category')} *</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {categories.map(cat => {
              const Icon = ICON_MAP[cat.icon]
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, category: cat.id, subcategory: '' }))}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                    form.category === cat.id
                      ? 'border-blue-600 bg-blue-50 text-blue-600'
                      : 'border-gray-200 hover:border-blue-300 text-gray-600'
                  }`}
                >
                  {Icon && <Icon size={20} />}
                  <span className="text-xs font-medium text-center leading-tight">{catalogLabel(cat, 'cat')}</span>
                </button>
              )
            })}
          </div>

          {/* Subcategory selector */}
          {form.category && subcategories[form.category]?.length > 0 && (
            <div className="mt-5 pt-5 border-t border-gray-100">
              <h3 className="text-sm font-semibold text-navy mb-3">{t('addListing.subcategory')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {subcategories[form.category].map(sub => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setForm(f => ({
                      ...f,
                      subcategory: sub.id,
                      otherDescription: '',
                      ...(['staff', 'consulting', 'software', 'training'].includes(f.category)
                        ? { title: subcategories[f.category]?.find(s => s.id === sub.id)?.label || '' }
                        : {}),
                    }))}
                    className={`text-left px-3 py-2.5 rounded-xl border-2 text-sm transition-all ${
                      form.subcategory === sub.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                        : 'border-gray-200 hover:border-blue-300 text-gray-600'
                    }`}
                  >
                    {catalogLabel(sub, 'subcat')}
                  </button>
                ))}
              </div>
              {form.subcategory?.endsWith('_other') && (
                <div className="mt-3">
                  <label className="block text-sm text-gray-600 mb-1.5">
                    {t('addListing.otherDesc')}
                  </label>
                  <input
                    type="text"
                    value={form.otherDescription}
                    onChange={e => set('otherDescription', e.target.value)}
                    placeholder={t('addListing.otherPlaceholder')}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Detallar ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-navy">{t('addListing.listingDetails')}</h2>

          {!['staff', 'consulting', 'software', 'training'].includes(form.category) && (
            <div>
              <label className="block text-sm font-medium text-navy mb-1.5">{t('addListing.titleLabel')}</label>
              <input
                type="text" value={form.title} maxLength={80}
                onChange={e => { set('title', e.target.value); setFieldErrors(fe => ({ ...fe, title: '' })) }}
                placeholder={placeholder.title}
                className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${fieldErrors.title ? 'border-red-400' : 'border-gray-200'}`}
              />
              <div className="flex justify-between mt-1">
                {fieldErrors.title ? <p className="text-red-500 text-xs">{fieldErrors.title}</p> : <span />}
                <p className="text-xs text-gray-400">{form.title.length}/80</p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">{t('addListing.description')}</label>
            <textarea
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder={placeholder.desc}
              rows={5}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">{t('addListing.keywordsLabel')}</label>
            <input
              type="text"
              value={form.keywords}
              onChange={e => set('keywords', e.target.value)}
              placeholder={t('addListing.keywordsPlaceholder')}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {!NO_CONDITION_categories.includes(form.category) && (
          <div>
            <label className="block text-sm font-medium text-navy mb-2">{t('addListing.condition')}</label>
            <div className="flex gap-3">
              {['Yeni', 'İşlənmiş'].map(c => (
                <label
                  key={c}
                  className={`flex-1 flex items-center justify-center py-3 rounded-xl border-2 cursor-pointer text-sm font-medium transition-all ${
                    form.condition === c ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'
                  }`}
                >
                  <input type="radio" name="condition" value={c} checked={form.condition === c}
                    onChange={() => set('condition', c)} className="sr-only" />
                  {c === 'Yeni' ? t('addListing.new') : t('addListing.used')}
                </label>
              ))}
            </div>
          </div>
          )}

          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">{t('addListing.city')}</label>
            <select
              value={form.city} onChange={e => { set('city', e.target.value); setFieldErrors(fe => ({ ...fe, city: '' })) }}
              className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:border-blue-500 bg-white ${fieldErrors.city ? 'border-red-400' : 'border-gray-200'}`}
            >
              <option value="">{t('addListing.selectCity')}</option>
              {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {fieldErrors.city && <p className="text-red-500 text-xs mt-1">{fieldErrors.city}</p>}
        </div>

        {/* ── Şəkillər ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-navy">{t('addListing.photosTitle')}</h2>
            <span className="text-sm text-gray-500 font-medium">{totalImages}/{MAX_FILES}</span>
          </div>

          {imageError && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 mb-4">
              <AlertCircle size={14} className="flex-shrink-0" />
              {imageError}
            </div>
          )}

          {/* Existing images */}
          {existingImages.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-gray-400 mb-2">{t('editListing.existingPhotos')}</p>
              <div className="grid grid-cols-4 gap-2">
                {existingImages.map((url, i) => (
                  <div key={url} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    {i === 0 && existingImages.length > 0 && (
                      <span className="absolute bottom-1 left-1 bg-blue-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                        {t('addListing.mainPhoto')}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeExisting(url)}
                      className="absolute top-1 right-1 w-5 h-5 bg-white rounded-full shadow flex items-center justify-center hover:bg-red-50"
                    >
                      <X size={11} className="text-gray-600" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* New file previews */}
          {newPreviews.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-gray-400 mb-2">{t('editListing.newPhotos')}</p>
              <div className="grid grid-cols-4 gap-2">
                {newPreviews.map((url, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-blue-200">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeNew(i)}
                      className="absolute top-1 right-1 w-5 h-5 bg-white rounded-full shadow flex items-center justify-center hover:bg-red-50"
                    >
                      <X size={11} className="text-gray-600" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload area */}
          {totalImages < MAX_FILES ? (
            <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-300 rounded-2xl cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors">
              <Upload size={24} className="text-gray-400 mb-1.5" />
              <span className="text-sm font-medium text-gray-600">{t('addListing.selectPhotos')}</span>
              <span className="text-xs text-gray-400 mt-0.5">
                {t('addListing.morePhotos', { count: MAX_FILES - totalImages })}
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-500">
              <Check size={14} className="text-green-600" />
              {t('editListing.maxPhotosReached')} ({MAX_FILES}/{MAX_FILES})
            </div>
          )}

          {totalImages === 0 && (
            <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-xs text-yellow-700 mt-3">
              <ImageOff size={14} />
              {t('addListing.noPhotoWarning')}
            </div>
          )}
        </div>

        {/* ── Qiymət ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-navy">{t('addListing.reviewPrice')}</h2>

          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">{t('addListing.priceLabel')}</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">₼</span>
              <input
                type="number"
                min="1"
                value={form.price}
                onChange={e => { set('price', e.target.value); setFieldErrors(fe => ({ ...fe, price: '' })) }}
                placeholder="0"
                className={`w-full pl-9 pr-4 py-3 border rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${fieldErrors.price ? 'border-red-400' : 'border-gray-200'}`}
              />
            </div>
            {fieldErrors.price && <p className="text-red-500 text-xs mt-1">{fieldErrors.price}</p>}
            {!fieldErrors.price && form.price !== '' && Number(form.price) < 1 && (
              <p className="text-xs text-red-600 mt-1">{t('editListing.minPrice')}</p>
            )}
          </div>

          {!NO_CONDITION_categories.includes(form.category) && (
            <div>
              <label className="block text-sm font-medium text-navy mb-3">{t('addListing.paymentType')}</label>
              <div className="flex flex-col gap-2">
                {PAYMENT_OPTS.map(({ value, label }) => (
                  <label
                    key={value}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 cursor-pointer transition-all ${
                      form.paymentTypes.includes(value)
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={form.paymentTypes.includes(value)}
                      onChange={() => set('paymentTypes', form.paymentTypes.includes(value) ? form.paymentTypes.filter(p => p !== value) : [...form.paymentTypes, value])}
                      className="accent-blue-600 rounded"
                    />
                    <span className={`text-sm font-medium ${form.paymentTypes.includes(value) ? 'text-blue-700' : 'text-gray-700'}`}>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="flex gap-3 justify-end">
          <Link
            to={backTo}
            className="px-6 py-3 border border-gray-200 text-navy font-semibold rounded-xl hover:bg-gray-50 transition-colors text-sm"
          >
            {t('editProfile.cancel')}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 disabled:opacity-60 transition-colors text-sm flex items-center gap-2"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? t('editProfile.saving') : t('editProfile.save')}
          </button>
        </div>

      </form>
    </div>
  )
}

// Resized, WebP versions of listing photos through Vercel's image optimizer.
// Widths and hosts must match "images" in vercel.json, or the request is refused.
const HOSTS = new Set([
  'ehlgmylgsaegsazobexw.supabase.co',
  'ompxjixoiidxvvwrvzem.supabase.co',
  'b2b.milliana.az',
])

export function resizedUrl(src, width) {
  if (typeof src !== 'string' || !src.startsWith('https://')) return null
  try {
    if (!HOSTS.has(new URL(src).hostname)) return null
  } catch {
    return null
  }
  return `/_vercel/image?url=${encodeURIComponent(src)}&w=${width}&q=75`
}

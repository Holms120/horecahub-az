import { supabase } from '../supabaseClient'
import { listingPath, parseListingParam, shortIdRange } from './urls'

// → { row } | { row: null, missing: true } | { row: null, error }
export async function fetchListingByParam(param, select, signal) {
  const ref = parseListingParam(param)
  if (!ref) return { row: null, missing: true }

  let q = supabase.from('listings').select(select)
  if (ref.uuid) {
    q = q.eq('id', ref.uuid)
  } else {
    const [from, to] = shortIdRange(ref.short)
    q = q.gte('id', from).lte('id', to)
  }
  q = q.limit(5)
  if (signal) q = q.abortSignal(signal)

  const { data, error } = await q
  if (error) return { row: null, error }
  if (!data.length) return { row: null, missing: true }
  // Two listings can share the 8 characters; the slug then tells them apart.
  return { row: data.find(r => listingPath(r) === `/listings/${param}`) || data[0] }
}

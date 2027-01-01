import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  // The server renders for anonymous visitors only: no session, no timers.
  import.meta.env.SSR ? { auth: { persistSession: false, autoRefreshToken: false } } : undefined,
)

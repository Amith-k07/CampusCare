import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const anonKey = process.env.SUPABASE_ANON_KEY
if (!url || !anonKey) console.warn('Supabase API configuration is missing; protected routes will return 503.')
export const authClient = url && anonKey ? createClient(url, anonKey, { auth: { persistSession: false } }) : null
export const serviceClient = url && process.env.SUPABASE_SERVICE_ROLE_KEY ? createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null

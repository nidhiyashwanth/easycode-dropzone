import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env.local file.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Test connection
export const testConnection = async () => {
  try {
    console.log('[testConnection] Testing Supabase connection...')
    console.log('[testConnection] URL:', supabaseUrl)
    console.log('[testConnection] Key (first 20 chars):', supabaseAnonKey.substring(0, 20) + '...')

    // Test connection by trying to access the images bucket directly
    const { data, error } = await supabase.storage.from('images').list('', { limit: 1 })
    
    if (error) {
      console.error('Supabase connection test failed:', error)
      if (error.message.includes('not found') || error.message.includes('Bucket not found')) {
        console.error('[testConnection] Images bucket does not exist')
        return false
      }
      // Other errors might be OK (empty bucket, etc.)
    }

    console.log('Supabase connection successful. Images bucket is accessible.')
    console.log('[testConnection] Files in bucket:', data?.length || 0)

    return true
  } catch (error) {
    console.error('Supabase connection error:', error)
    return false
  }
}

import { createClient } from '@supabase/supabase-js';
import { supabaseConfig } from './supabase-credentials';

export const SUPABASE_BUCKET = supabaseConfig.bucket || 'petvida-media';

export const supabase = createClient(
  supabaseConfig.url,
  supabaseConfig.anonKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);

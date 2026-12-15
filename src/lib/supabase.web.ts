import type { SupabaseClient } from '@supabase/supabase-js';

// The web build is only for development; signing in and cloud saves are phone-only
export const supabase: SupabaseClient | null = null;

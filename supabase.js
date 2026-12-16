
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Your Supabase project URL
const SUPABASE_URL = "https://epesnlwqdccpwgvmifab.supabase.co";

// Your Supabase publishable key
const SUPABASE_KEY = "sb_publishable_tUJ4RrlX9Ns-b4e0QAgSrw_CaaIT0iL";

// Connect to Supabase
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

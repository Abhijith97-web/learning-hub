import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

// Read the address before supabase-js consumes the token in it.
const hash = new URLSearchParams(location.hash.slice(1));
export const linkInfo = {
  type: hash.get('type'),
  error: hash.get('error_description'),
};

export const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

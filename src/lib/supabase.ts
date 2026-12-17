import { createClient } from '@supabase/supabase-js';
import { isDemo } from './demo';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const hasSupabase = !!(supabaseUrl && supabaseKey);

// A demo tab must never restore, refresh or sign out a real session. Disable
// network access here too, including for any future direct Storage/Auth call.
export const supabase = !isDemo && hasSupabase
    ? createClient(supabaseUrl, supabaseKey)
    : createClient('https://offline.invalid', 'offline', {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: {
            fetch: async () => Response.json(
                { message: 'La cuenta en línea no está disponible en este modo.' },
                { status: 503 }
            ),
        },
    });


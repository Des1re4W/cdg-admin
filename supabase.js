const SUPABASE_URL = "https://ngszstmrfajqjcxkmsde.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VZj4uknUpQ3cM_BKbuP7WQ_qLol3iDT";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);

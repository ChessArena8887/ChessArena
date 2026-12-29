import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://yyyypmhlpiiowakgyxsi.supabase.co';
const supabaseAnonKey = 'sb_publishable_EI_4fH5w0yCktIjmdYEwWw_PfcRk_Xn';

export const supabase = createClient(supabaseUrl, supabaseAnonKey) ;



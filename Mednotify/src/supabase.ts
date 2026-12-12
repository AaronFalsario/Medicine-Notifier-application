import { createClient } from '@supabase/supabase-js';

export type ReminderRow = {
  id: string;
  user_id: string;
  name: string;
  dose: string;
  reminder_time: string;
  repeat_daily: boolean;
  last_taken_on: string | null;
  created_at: string;
};

type Database = {
  public: {
    Tables: {
      medication_reminders: {
        Row: ReminderRow;
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          dose: string;
          reminder_time: string;
          repeat_daily?: boolean;
          last_taken_on?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          dose?: string;
          reminder_time?: string;
          repeat_daily?: boolean;
          last_taken_on?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

const createSupabaseClient = () => {
  const supabaseUrl = import.meta.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = import.meta.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) return null;

  return createClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      persistSession: true,
    },
  });
};

export const supabase = createSupabaseClient();
export const isSupabaseConfigured = supabase !== null;

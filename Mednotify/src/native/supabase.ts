import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export type ReminderRow = {
  id: string;
  user_id: string;
  name: string;
  dose: string;
  reminder_time: string;
  repeat_daily: boolean;
  last_taken_on: string | null;
  instructions: string | null;
  stock_remaining: number | null;
  stock_unit: string;
  units_per_dose: number;
  low_stock_threshold: number;
  created_at: string;
};

export type DoseLogRow = {
  id: string;
  reminder_id: string | null;
  user_id: string;
  dose_date: string;
  taken_at: string;
  medicine_name: string;
  dose: string;
  reminder_time: string;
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
          instructions?: string | null;
          stock_remaining?: number | null;
          stock_unit?: string;
          units_per_dose?: number;
          low_stock_threshold?: number;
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
          instructions?: string | null;
          stock_remaining?: number | null;
          stock_unit?: string;
          units_per_dose?: number;
          low_stock_threshold?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      medication_dose_logs: {
        Row: DoseLogRow;
        Insert: {
          id?: string;
          reminder_id?: string | null;
          user_id: string;
          dose_date: string;
          taken_at?: string;
          medicine_name: string;
          dose: string;
          reminder_time: string;
        };
        Update: {
          id?: string;
          reminder_id?: string | null;
          user_id?: string;
          dose_date?: string;
          taken_at?: string;
          medicine_name?: string;
          dose?: string;
          reminder_time?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_medication_dose_taken: {
        Args: {
          p_reminder_id: string;
          p_taken: boolean;
          p_dose_date: string;
        };
        Returns: number | null;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = supabaseUrl && supabaseKey
  ? createClient<Database>(supabaseUrl, supabaseKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export const isSupabaseConfigured = supabase !== null;

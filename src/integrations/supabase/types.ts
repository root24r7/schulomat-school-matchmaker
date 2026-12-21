export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      criteria: {
        Row: {
          category: string
          created_at: string
          id: string
          key: string
          label: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          key: string
          label: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          key?: string
          label?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          school_id: string | null
          school_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          school_id?: string | null
          school_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          school_id?: string | null
          school_name?: string | null
        }
        Relationships: []
      }
      geocoding_request_guard: {
        Row: {
          busy_until: string
          id: number
          next_allowed_at: string
          token: string | null
        }
        ComputedFields: never
        Insert: {
          busy_until?: string
          id: number
          next_allowed_at?: string
          token?: string | null
        }
        Update: {
          busy_until?: string
          id?: number
          next_allowed_at?: string
          token?: string | null
        }
        Relationships: []
      }
      partner_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
        }
        Relationships: []
      }
      registration_deadlines: {
        Row: {
          level: string
          period: string
          state: string
          steps: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          level: string
          period?: string
          state: string
          steps?: string
          updated_at?: string
        }
        Update: {
          level?: string
          period?: string
          state?: string
          steps?: string
          updated_at?: string
        }
        Relationships: []
      }
      school_criteria: {
        Row: {
          criterion_id: string
          evidence_quote: string | null
          id: string
          school_id: string
          source_url: string | null
          status: string
          updated_at: string
          value: boolean | null
        }
        ComputedFields: never
        Insert: {
          criterion_id: string
          evidence_quote?: string | null
          id?: string
          school_id: string
          source_url?: string | null
          status?: string
          updated_at?: string
          value?: boolean | null
        }
        Update: {
          criterion_id?: string
          evidence_quote?: string | null
          id?: string
          school_id?: string
          source_url?: string | null
          status?: string
          updated_at?: string
          value?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "school_criteria_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_criteria_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          data: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      state_rules: {
        Row: {
          anzahl_wuensche: number | null
          empfehlung_bindend: boolean | null
          grundschule_prinzip: string | null
          hinweis_text: string | null
          state: string
        }
        ComputedFields: never
        Insert: {
          anzahl_wuensche?: number | null
          empfehlung_bindend?: boolean | null
          grundschule_prinzip?: string | null
          hinweis_text?: string | null
          state: string
        }
        Update: {
          anzahl_wuensche?: number | null
          empfehlung_bindend?: boolean | null
          grundschule_prinzip?: string | null
          hinweis_text?: string | null
          state?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      catalog_criterion_availability: {
        Args: Record<PropertyKey, never>
        Returns: {
          criterion: string
          entries: number
          level: string
          state: string
        }[]
      }
      catalog_state_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          schools: number
          state: string
        }[]
      }
      claim_geocoding_request: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      release_geocoding_request: {
        Args: { pause_ms?: number; request_token: string }
        Returns: undefined
      }
      save_school_geocoding: {
        Args: {
          latitude: number
          longitude: number
          matched: boolean
          school_address: string
          school_id: string
        }
        Returns: boolean
      }
      schools_in_area: {
        Args: {
          max_lat: number
          max_lng: number
          min_lat: number
          min_lng: number
        }
        Returns: {
          data: Json
          id: string
        }[]
      }
      search_schools_by_name: {
        Args: { _query: string; _state: string }
        Returns: {
          data: Json
          id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

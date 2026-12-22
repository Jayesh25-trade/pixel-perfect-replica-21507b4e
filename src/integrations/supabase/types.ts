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
      allowed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      firm_members: {
        Row: {
          created_at: string
          email: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      loads: {
        Row: {
          agency_id: string
          buy_rate: number
          buyer_id: string | null
          created_at: string
          credit_days: number | null
          deleted_at: string | null
          freight_rate: number
          id: string
          load_date: string
          material: string
          sale_date: string | null
          sale_rate: number | null
          supplier_id: string
          tons_bought: number
          tons_loaded: number
          tons_received: number | null
          truck_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          buy_rate: number
          buyer_id?: string | null
          created_at?: string
          credit_days?: number | null
          deleted_at?: string | null
          freight_rate: number
          id?: string
          load_date?: string
          material: string
          sale_date?: string | null
          sale_rate?: number | null
          supplier_id: string
          tons_bought: number
          tons_loaded: number
          tons_received?: number | null
          truck_number: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          buy_rate?: number
          buyer_id?: string | null
          created_at?: string
          credit_days?: number | null
          deleted_at?: string | null
          freight_rate?: number
          id?: string
          load_date?: string
          material?: string
          sale_date?: string | null
          sale_rate?: number | null
          supplier_id?: string
          tons_bought?: number
          tons_loaded?: number
          tons_received?: number | null
          truck_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
          {
            foreignKeyName: "loads_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
          {
            foreignKeyName: "loads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
        ]
      }
      parties: {
        Row: {
          created_at: string
          credit_days: number | null
          deleted_at: string | null
          id: string
          name: string
          phone: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_days?: number | null
          deleted_at?: string | null
          id?: string
          name: string
          phone?: string | null
          type: string
        }
        Update: {
          created_at?: string
          credit_days?: number | null
          deleted_at?: string | null
          id?: string
          name?: string
          phone?: string | null
          type?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          deleted_at: string | null
          id: string
          kind: string
          load_id: string
          mode: string
          party_id: string
          payment_date: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          kind: string
          load_id: string
          mode: string
          party_id: string
          payment_date?: string
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          kind?: string
          load_id?: string
          mode?: string
          party_id?: string
          payment_date?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "load_details_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "loads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
        ]
      }
      sardarji_payments: {
        Row: {
          amount: number
          created_at: string
          deleted_at: string | null
          id: string
          mode: Database["public"]["Enums"]["payment_mode"]
          note: string | null
          payment_date: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["payment_mode"]
          note?: string | null
          payment_date?: string
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["payment_mode"]
          note?: string | null
          payment_date?: string
          reference?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          default_credit_days: number
          gst_rate_briquette: number
          gst_rate_coal: number
          id: string
          tcs_rate_purchase: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          default_credit_days?: number
          gst_rate_briquette?: number
          gst_rate_coal?: number
          id?: string
          tcs_rate_purchase?: number
          updated_at?: string
        }
        Update: {
          default_credit_days?: number
          gst_rate_briquette?: number
          gst_rate_coal?: number
          id?: string
          tcs_rate_purchase?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      load_details_view: {
        Row: {
          agency_id: string | null
          agency_name: string | null
          buy_rate: number | null
          buyer_id: string | null
          buyer_name: string | null
          created_at: string | null
          credit_days: number | null
          deleted_at: string | null
          due_date: string | null
          freight_amount: number | null
          freight_paid: number | null
          freight_pending: number | null
          freight_rate: number | null
          gst_rate: number | null
          id: string | null
          is_overdue: boolean | null
          load_date: string | null
          material: string | null
          profit: number | null
          profit_per_ton: number | null
          purchase_amount: number | null
          purchase_gst: number | null
          purchase_paid: number | null
          purchase_pending: number | null
          purchase_tcs: number | null
          purchase_total: number | null
          sale_amount: number | null
          sale_date: string | null
          sale_gst: number | null
          sale_paid: number | null
          sale_pending: number | null
          sale_rate: number | null
          sale_total: number | null
          shortage_tons: number | null
          supplier_id: string | null
          supplier_name: string | null
          tcs_rate: number | null
          tons_bought: number | null
          tons_loaded: number | null
          tons_received: number | null
          truck_number: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "loads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
          {
            foreignKeyName: "loads_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
          {
            foreignKeyName: "loads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "party_balances_view"
            referencedColumns: ["party_id"]
          },
        ]
      }
      monthly_reports_view: {
        Row: {
          freight_amount: number | null
          gst_collected: number | null
          gst_paid: number | null
          loads_count: number | null
          month_start: string | null
          net_gst: number | null
          profit: number | null
          purchase_amount: number | null
          sale_amount: number | null
          sale_month: string | null
          shortage_tons: number | null
          tons_bought: number | null
          tons_sold: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      party_balances_view: {
        Row: {
          credit_days: number | null
          party_id: string | null
          party_name: string | null
          party_type: string | null
          pending_balance: number | null
          phone: string | null
          total_billed: number | null
          total_paid: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      unsold_stock_view: {
        Row: {
          total_unsold_cost_basis: number | null
          unsold_freight_cost: number | null
          unsold_loads: number | null
          unsold_purchase_cost: number | null
          unsold_purchase_total_with_gst: number | null
          unsold_tons: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      is_firm_member: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      payment_mode: "Bank" | "UPI" | "Cash" | "Cheque"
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
    Enums: {
      payment_mode: ["Bank", "UPI", "Cash", "Cheque"],
    },
  },
} as const

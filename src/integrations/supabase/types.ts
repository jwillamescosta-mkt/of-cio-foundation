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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      catalog_items: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          id: string
          name: string
          org_id: string
          position: number
          prices: NonNullable<Json>
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          name: string
          org_id: string
          position?: number
          prices?: NonNullable<Json>
          unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          org_id?: string
          position?: number
          prices?: NonNullable<Json>
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_item_supplies: {
        Row: {
          catalog_item_id: string
          created_at: string
          id: string
          level_id: string | null
          org_id: string
          qty: number
          supply_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id: string
          created_at?: string
          id?: string
          level_id?: string | null
          org_id: string
          qty: number
          supply_id: string
        }
        Update: {
          catalog_item_id?: string
          created_at?: string
          id?: string
          level_id?: string | null
          org_id?: string
          qty?: number
          supply_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_item_supplies_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_item_supplies_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "service_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_item_supplies_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_item_supplies_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address_city: string | null
          address_complement: string | null
          address_district: string | null
          address_number: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          created_at: string
          document_number: string | null
          document_type: Database["public"]["Enums"]["document_type"] | null
          email: string | null
          id: string
          name: string
          notes: string | null
          org_id: string
          phone: string | null
          source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          created_at?: string
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          org_id: string
          phone?: string | null
          source?: string | null
          updated_at?: string
        }
        Update: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          created_at?: string
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          org_id?: string
          phone?: string | null
          source?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invited_emails: {
        Row: {
          created_at: string
          email: string
          invited_by: string | null
          note: string | null
          signed_up_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          invited_by?: string | null
          note?: string | null
          signed_up_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          invited_by?: string | null
          note?: string | null
          signed_up_at?: string | null
        }
        Relationships: []
      }
      issued_documents: {
        Row: {
          amount_cents: number | null
          client_id: string | null
          content: NonNullable<Json>
          created_by: string | null
          id: string
          issued_at: string
          kind: string
          number: number
          org_id: string
          quote_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          client_id?: string | null
          content: NonNullable<Json>
          created_by?: string | null
          id?: string
          issued_at?: string
          kind: string
          number: number
          org_id: string
          quote_id?: string | null
          version?: number
        }
        Update: {
          amount_cents?: number | null
          client_id?: string | null
          content?: NonNullable<Json>
          created_by?: string | null
          id?: string
          issued_at?: string
          kind?: string
          number?: number
          org_id?: string
          quote_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "issued_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issued_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issued_documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issued_documents_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          org_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          org_id: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address_city: string | null
          address_complement: string | null
          address_district: string | null
          address_number: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          bank_account: string | null
          bank_account_type:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency: string | null
          brand_color: string | null
          brand_source: string
          closing_message: Json | null
          social_proof: Json | null
          bank_name: string | null
          created_at: string
          document_number: string | null
          document_type: Database["public"]["Enums"]["document_type"] | null
          id: string
          legal_name: string | null
          logo_url: string | null
          name: string
          phone: string | null
          pix_key: string | null
          pix_key_type: Database["public"]["Enums"]["pix_key_type"] | null
          segment: string | null
          signature_url: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bank_account?: string | null
          bank_account_type?:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency?: string | null
          brand_color?: string | null
          brand_source?: string
          closing_message?: Json | null
          social_proof?: Json | null
          bank_name?: string | null
          created_at?: string
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          phone?: string | null
          pix_key?: string | null
          pix_key_type?: Database["public"]["Enums"]["pix_key_type"] | null
          segment?: string | null
          signature_url?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bank_account?: string | null
          bank_account_type?:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency?: string | null
          brand_color?: string | null
          brand_source?: string
          closing_message?: Json | null
          social_proof?: Json | null
          bank_name?: string | null
          created_at?: string
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          phone?: string | null
          pix_key?: string | null
          pix_key_type?: Database["public"]["Enums"]["pix_key_type"] | null
          segment?: string | null
          signature_url?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address_city: string | null
          address_complement: string | null
          address_district: string | null
          address_number: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          avatar_url: string | null
          bank_account: string | null
          bank_account_type:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency: string | null
          bank_name: string | null
          created_at: string
          display_name: string | null
          document_number: string | null
          document_type: Database["public"]["Enums"]["document_type"] | null
          email: string | null
          id: string
          legal_name: string | null
          logo_url: string | null
          pix_key: string | null
          pix_key_type: Database["public"]["Enums"]["pix_key_type"] | null
          signature_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          avatar_url?: string | null
          bank_account?: string | null
          bank_account_type?:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency?: string | null
          bank_name?: string | null
          created_at?: string
          display_name?: string | null
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          email?: string | null
          id: string
          legal_name?: string | null
          logo_url?: string | null
          pix_key?: string | null
          pix_key_type?: Database["public"]["Enums"]["pix_key_type"] | null
          signature_url?: string | null
          updated_at?: string
        }
        Update: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          avatar_url?: string | null
          bank_account?: string | null
          bank_account_type?:
            | Database["public"]["Enums"]["bank_account_type"]
            | null
          bank_agency?: string | null
          bank_name?: string | null
          created_at?: string
          display_name?: string | null
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_type"] | null
          email?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          pix_key?: string | null
          pix_key_type?: Database["public"]["Enums"]["pix_key_type"] | null
          signature_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          org_id: string
          purchased_on: string
          supplier: string | null
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          org_id: string
          purchased_on?: string
          supplier?: string | null
          total_cents?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          org_id?: string
          purchased_on?: string
          supplier?: string | null
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          approved_at: string | null
          chosen_level_id: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          done_at: string | null
          discount_cents: number
          id: string
          include_closing: boolean
          include_proof: boolean
          items: NonNullable<Json>
          labor_cents: number | null
          levels: NonNullable<Json>
          margin_pct: number | null
          materials: NonNullable<Json>
          notes: string | null
          number: number
          org_id: string
          sent_at: string | null
          service_address: string | null
          service_date: string | null
          supply_cost_cents: number | null
          status: string
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          chosen_level_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          discount_cents?: number
          id?: string
          include_closing?: boolean
          include_proof?: boolean
          items?: NonNullable<Json>
          labor_cents?: number | null
          levels?: NonNullable<Json>
          margin_pct?: number | null
          materials?: NonNullable<Json>
          notes?: string | null
          number: number
          org_id: string
          sent_at?: string | null
          service_address?: string | null
          service_date?: string | null
          supply_cost_cents?: number | null
          status?: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          approved_at?: string | null
          chosen_level_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          discount_cents?: number
          id?: string
          include_closing?: boolean
          include_proof?: boolean
          items?: NonNullable<Json>
          labor_cents?: number | null
          levels?: NonNullable<Json>
          margin_pct?: number | null
          materials?: NonNullable<Json>
          notes?: string | null
          number?: number
          org_id?: string
          sent_at?: string | null
          service_address?: string | null
          service_date?: string | null
          supply_cost_cents?: number | null
          status?: string
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_levels: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          org_id: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          org_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          org_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_levels_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplies: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          id: string
          min_qty: number
          name: string
          org_id: string
          position: number
          stock_qty: number
          unit: string
          unit_cost_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          min_qty?: number
          name: string
          org_id: string
          position?: number
          stock_qty?: number
          unit?: string
          unit_cost_cents?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          id?: string
          min_qty?: number
          name?: string
          org_id?: string
          position?: number
          stock_qty?: number
          unit?: string
          unit_cost_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplies_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      supply_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          org_id: string
          purchase_id: string | null
          qty: number
          quote_id: string | null
          supply_id: string
          total_cents: number
          unit_cost_cents: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          org_id: string
          purchase_id?: string | null
          qty: number
          quote_id?: string | null
          supply_id: string
          total_cents?: number
          unit_cost_cents?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          org_id?: string
          purchase_id?: string | null
          qty?: number
          quote_id?: string | null
          supply_id?: string
          total_cents?: number
          unit_cost_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supply_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_movements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_movements_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_movements_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_movements_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_feedback: {
        Row: {
          created_at: string
          decision: string
          email: string
          id: string
          opinion: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          email: string
          id?: string
          opinion?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          decision?: string
          email?: string
          id?: string
          opinion?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      trial_periods: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          ends_on: string
          starts_on: string
          subscribed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          ends_on: string
          starts_on?: string
          subscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          ends_on?: string
          starts_on?: string
          subscribed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_periods_email_fkey"
            columns: ["email"]
            isOneToOne: true
            referencedRelation: "invited_emails"
            referencedColumns: ["email"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      concluir_servico: { Args: { _quote_id: string }; Returns: number }
      conta_so_leitura: { Args: never; Returns: boolean }
      get_user_org_ids: { Args: { _user_id: string }; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hoje_no_oficio: { Args: never; Returns: string }
      is_org_manager: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      meu_periodo_de_teste: {
        Args: never
        Returns: {
          answered_at: string | null
          ends_on: string
          starts_on: string
          subscribed: boolean
          today: string
        }[]
      }
      reabrir_servico: { Args: { _quote_id: string }; Returns: undefined }
      registrar_compra: {
        Args: {
          _invoice_number: string | null
          _itens: Json
          _notes: string | null
          _org_id: string
          _purchased_on: string | null
          _supplier: string | null
        }
        Returns: string
      }
      responder_periodo_de_teste: {
        Args: { _decision: string; _opinion: string }
        Returns: undefined
      }
      salvar_consumo_item: {
        Args: { _catalog_item_id: string; _linhas: Json }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      bank_account_type: "checking" | "savings"
      document_type: "cpf" | "cnpj"
      org_member_role: "owner" | "admin" | "member"
      pix_key_type: "cpf" | "cnpj" | "email" | "phone" | "random"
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
      app_role: ["admin", "user"],
      bank_account_type: ["checking", "savings"],
      document_type: ["cpf", "cnpj"],
      org_member_role: ["owner", "admin", "member"],
      pix_key_type: ["cpf", "cnpj", "email", "phone", "random"],
    },
  },
} as const

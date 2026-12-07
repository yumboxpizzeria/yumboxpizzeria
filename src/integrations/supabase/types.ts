export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json | null;
          entity: string;
          entity_id: string | null;
          id: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json | null;
          entity: string;
          entity_id?: string | null;
          id?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json | null;
          entity?: string;
          entity_id?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          created_at: string;
          icon: string | null;
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          address: string | null;
          area_id: string | null;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          phone: string;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          area_id?: string | null;
          created_at?: string;
          email?: string | null;
          full_name: string;
          id?: string;
          phone: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          area_id?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_area_id_fkey";
            columns: ["area_id"];
            isOneToOne: false;
            referencedRelation: "delivery_areas";
            referencedColumns: ["id"];
          },
        ];
      };
      deals: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          image_url: string | null;
          is_active: boolean;
          is_available: boolean;
          name: string;
          price: number;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          is_available?: boolean;
          name: string;
          price: number;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          is_available?: boolean;
          name?: string;
          price?: number;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      delivery_areas: {
        Row: {
          created_at: string;
          fee: number;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          fee?: number;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          fee?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          amount: number;
          category: Database["public"]["Enums"]["expense_category"];
          created_at: string;
          created_by: string | null;
          description: string | null;
          expense_date: string;
          id: string;
          payment_method: Database["public"]["Enums"]["expense_method"];
          updated_at: string;
        };
        Insert: {
          amount: number;
          category: Database["public"]["Enums"]["expense_category"];
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          expense_date?: string;
          id?: string;
          payment_method: Database["public"]["Enums"]["expense_method"];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          category?: Database["public"]["Enums"]["expense_category"];
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          expense_date?: string;
          id?: string;
          payment_method?: Database["public"]["Enums"]["expense_method"];
          updated_at?: string;
        };
        Relationships: [];
      };
      modifier_options: {
        Row: {
          created_at: string;
          id: string;
          is_available: boolean;
          modifier_id: string;
          name: string;
          price: number;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_available?: boolean;
          modifier_id: string;
          name: string;
          price?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_available?: boolean;
          modifier_id?: string;
          name?: string;
          price?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "modifier_options_modifier_id_fkey";
            columns: ["modifier_id"];
            isOneToOne: false;
            referencedRelation: "modifiers";
            referencedColumns: ["id"];
          },
        ];
      };
      modifiers: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          max_select: number;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          max_select?: number;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          max_select?: number;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_item_modifiers: {
        Row: {
          created_at: string;
          id: string;
          modifier_option_id: string | null;
          name: string;
          order_item_id: string;
          price: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          modifier_option_id?: string | null;
          name: string;
          order_item_id: string;
          price: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          modifier_option_id?: string | null;
          name?: string;
          order_item_id?: string;
          price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_item_modifiers_modifier_option_id_fkey";
            columns: ["modifier_option_id"];
            isOneToOne: false;
            referencedRelation: "modifier_options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_item_modifiers_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "order_items";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          created_at: string;
          deal_id: string | null;
          id: string;
          item_name: string;
          line_total: number;
          order_id: string;
          product_id: string | null;
          quantity: number;
          unit_price: number;
          variant_id: string | null;
          variant_name: string | null;
        };
        Insert: {
          created_at?: string;
          deal_id?: string | null;
          id?: string;
          item_name: string;
          line_total: number;
          order_id: string;
          product_id?: string | null;
          quantity: number;
          unit_price: number;
          variant_id?: string | null;
          variant_name?: string | null;
        };
        Update: {
          created_at?: string;
          deal_id?: string | null;
          id?: string;
          item_name?: string;
          line_total?: number;
          order_id?: string;
          product_id?: string | null;
          quantity?: number;
          unit_price?: number;
          variant_id?: string | null;
          variant_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_deal_id_fkey";
            columns: ["deal_id"];
            isOneToOne: false;
            referencedRelation: "deals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      order_status_history: {
        Row: {
          changed_by: string | null;
          created_at: string;
          from_status: Database["public"]["Enums"]["order_status"] | null;
          id: string;
          note: string | null;
          order_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        Insert: {
          changed_by?: string | null;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: string;
          note?: string | null;
          order_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        Update: {
          changed_by?: string | null;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: string;
          note?: string | null;
          order_id?: string;
          to_status?: Database["public"]["Enums"]["order_status"];
        };
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          address: string | null;
          area_id: string | null;
          area_name: string | null;
          cancel_reason: string | null;
          created_at: string;
          created_by: string | null;
          customer_email: string | null;
          customer_id: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at: string | null;
          delivery_fee: number;
          delivery_fee_confirmed: boolean;
          dispatched_at: string | null;
          id: string;
          idempotency_key: string | null;
          instructions: string | null;
          order_number: string;
          order_type: Database["public"]["Enums"]["order_type"];
          rider_id: string | null;
          rider_name: string | null;
          source: Database["public"]["Enums"]["order_source"];
          status: Database["public"]["Enums"]["order_status"];
          subtotal: number;
          total: number;
          tracking_token: string;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          area_id?: string | null;
          area_name?: string | null;
          cancel_reason?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_email?: string | null;
          customer_id?: string | null;
          customer_name: string;
          customer_phone: string;
          delivered_at?: string | null;
          delivery_fee?: number;
          delivery_fee_confirmed?: boolean;
          dispatched_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          instructions?: string | null;
          order_number?: string;
          order_type: Database["public"]["Enums"]["order_type"];
          rider_id?: string | null;
          rider_name?: string | null;
          source?: Database["public"]["Enums"]["order_source"];
          status?: Database["public"]["Enums"]["order_status"];
          subtotal: number;
          total: number;
          tracking_token?: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          area_id?: string | null;
          area_name?: string | null;
          cancel_reason?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_email?: string | null;
          customer_id?: string | null;
          customer_name?: string;
          customer_phone?: string;
          delivered_at?: string | null;
          delivery_fee?: number;
          delivery_fee_confirmed?: boolean;
          dispatched_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          instructions?: string | null;
          order_number?: string;
          order_type?: Database["public"]["Enums"]["order_type"];
          rider_id?: string | null;
          rider_name?: string | null;
          source?: Database["public"]["Enums"]["order_source"];
          status?: Database["public"]["Enums"]["order_status"];
          subtotal?: number;
          total?: number;
          tracking_token?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_area_id_fkey";
            columns: ["area_id"];
            isOneToOne: false;
            referencedRelation: "delivery_areas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          amount_tendered: number | null;
          created_at: string;
          id: string;
          method: Database["public"]["Enums"]["payment_method"];
          order_id: string;
          recorded_by: string | null;
          reference: string | null;
          status: Database["public"]["Enums"]["payment_status"];
          updated_at: string;
        };
        Insert: {
          amount: number;
          amount_tendered?: number | null;
          created_at?: string;
          id?: string;
          method: Database["public"]["Enums"]["payment_method"];
          order_id: string;
          recorded_by?: string | null;
          reference?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          amount_tendered?: number | null;
          created_at?: string;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          order_id?: string;
          recorded_by?: string | null;
          reference?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      product_modifiers: {
        Row: {
          modifier_id: string;
          product_id: string;
        };
        Insert: {
          modifier_id: string;
          product_id: string;
        };
        Update: {
          modifier_id?: string;
          product_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_modifiers_modifier_id_fkey";
            columns: ["modifier_id"];
            isOneToOne: false;
            referencedRelation: "modifiers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_modifiers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_variants: {
        Row: {
          created_at: string;
          id: string;
          is_available: boolean;
          name: string;
          price: number;
          product_id: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_available?: boolean;
          name: string;
          price: number;
          product_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_available?: boolean;
          name?: string;
          price?: number;
          product_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          base_price: number | null;
          category_id: string;
          created_at: string;
          description: string | null;
          id: string;
          image_url: string | null;
          is_active: boolean;
          is_available: boolean;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          base_price?: number | null;
          category_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          is_available?: boolean;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          base_price?: number | null;
          category_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          is_available?: boolean;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          full_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          full_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      riders: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          phone: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          phone: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          value: Json;
        };
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          value: Json;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          value?: Json;
        };
        Relationships: [];
      };
      shifts: {
        Row: {
          cash_expenses: number | null;
          cash_sales: number | null;
          closed_at: string | null;
          closed_by: string | null;
          counted_cash: number | null;
          created_at: string;
          difference: number | null;
          expected_cash: number | null;
          id: string;
          note: string | null;
          opened_at: string;
          opened_by: string;
          opening_cash: number;
          rider_cash: number | null;
        };
        Insert: {
          cash_expenses?: number | null;
          cash_sales?: number | null;
          closed_at?: string | null;
          closed_by?: string | null;
          counted_cash?: number | null;
          created_at?: string;
          difference?: number | null;
          expected_cash?: number | null;
          id?: string;
          note?: string | null;
          opened_at?: string;
          opened_by: string;
          opening_cash: number;
          rider_cash?: number | null;
        };
        Update: {
          cash_expenses?: number | null;
          cash_sales?: number | null;
          closed_at?: string | null;
          closed_by?: string | null;
          counted_cash?: number | null;
          created_at?: string;
          difference?: number | null;
          expected_cash?: number | null;
          id?: string;
          note?: string | null;
          opened_at?: string;
          opened_by?: string;
          opening_cash?: number;
          rider_cash?: number | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      _create_order: {
        Args: {
          _source: Database["public"]["Enums"]["order_source"];
          _status: Database["public"]["Enums"]["order_status"];
          p: Json;
        };
        Returns: Json;
      };
      admin_list_staff: {
        Args: never;
        Returns: {
          created_at: string;
          email: string;
          full_name: string;
          roles: string[];
          user_id: string;
        }[];
      };
      admin_set_role: {
        Args: {
          _grant: boolean;
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: undefined;
      };
      assign_rider: {
        Args: {
          _order_id: string;
          _rider_id?: string | null;
          _rider_name?: string | null;
        };
        Returns: undefined;
      };
      close_shift: {
        Args: { _counted_cash: number; _note: string; _shift_id: string };
        Returns: Json;
      };
      current_shift: { Args: never; Returns: Json };
      get_order_by_token: { Args: { _token: string }; Returns: Json };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_manager: { Args: { _user_id: string }; Returns: boolean };
      is_staff: { Args: { _user_id: string }; Returns: boolean };
      kitchen_queue: { Args: never; Returns: Json };
      open_shift: { Args: { _opening_cash: number }; Returns: string };
      order_summary: { Args: { _order_id: string }; Returns: Json };
      place_order: { Args: { p: Json }; Returns: Json };
      pos_place_order: { Args: { p: Json }; Returns: Json };
      record_payment: {
        Args: {
          _amount_tendered?: number;
          _method: Database["public"]["Enums"]["payment_method"];
          _order_id: string;
          _reference?: string;
        };
        Returns: undefined;
      };
      rider_shift_summary: {
        Args: { _shift_id?: string | null };
        Returns: Json;
      };
      sales_report: { Args: { _from: string; _to: string }; Returns: Json };
      set_delivery_fee: {
        Args: { _fee: number; _order_id: string };
        Returns: Json;
      };
      set_delivery_status: {
        Args: { _order_id: string; _state: string };
        Returns: undefined;
      };
      shift_cash_breakdown: { Args: { _since: string }; Returns: Json };
      shift_cash_expenses: { Args: { _since: string }; Returns: number };
      shift_cash_sales: { Args: { _since: string }; Returns: number };
      track_order: {
        Args: { _order_number: string; _phone: string };
        Returns: Json;
      };
      update_order_status: {
        Args: {
          _note?: string;
          _order_id: string;
          _status: Database["public"]["Enums"]["order_status"];
        };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "admin" | "manager" | "cashier" | "kitchen";
      expense_category:
        | "rent"
        | "electricity"
        | "gas"
        | "supplies"
        | "salaries"
        | "delivery_fuel"
        | "maintenance"
        | "other";
      expense_method: "cash" | "bank" | "jazzcash" | "easypaisa";
      order_source: "online" | "pos" | "walk_in" | "phone" | "website";
      order_status:
        | "pending"
        | "accepted"
        | "preparing"
        | "ready"
        | "out_for_delivery"
        | "completed"
        | "cancelled";
      order_type: "delivery" | "collection" | "walk_in";
      payment_method: "cash" | "jazzcash" | "easypaisa" | "card";
      payment_status: "pending" | "paid" | "refunded" | "void";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "manager", "cashier", "kitchen"],
      expense_category: [
        "rent",
        "electricity",
        "gas",
        "supplies",
        "salaries",
        "delivery_fuel",
        "maintenance",
        "other",
      ],
      expense_method: ["cash", "bank", "jazzcash", "easypaisa"],
      order_source: ["online", "pos", "walk_in", "phone", "website"],
      order_status: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "out_for_delivery",
        "completed",
        "cancelled",
      ],
      order_type: ["delivery", "collection", "walk_in"],
      payment_method: ["cash", "jazzcash", "easypaisa", "card"],
      payment_status: ["pending", "paid", "refunded", "void"],
    },
  },
} as const;

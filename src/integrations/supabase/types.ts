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
      ai_generated_images: {
        Row: {
          brand_palette_injected: boolean
          created_at: string
          creativity_score: number
          details_score: number
          id: string
          image_url: string
          inserted_into_section: boolean
          is_transparent_asset: boolean
          model_name: string
          negative_prompt: string | null
          project_id: string
          prompt: string
          resolution: string
          section_id: string | null
          style_preset: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_palette_injected?: boolean
          created_at?: string
          creativity_score?: number
          details_score?: number
          id?: string
          image_url: string
          inserted_into_section?: boolean
          is_transparent_asset?: boolean
          model_name?: string
          negative_prompt?: string | null
          project_id: string
          prompt: string
          resolution?: string
          section_id?: string | null
          style_preset?: string
          user_id: string
        }
        Update: {
          brand_palette_injected?: boolean
          created_at?: string
          creativity_score?: number
          details_score?: number
          id?: string
          image_url?: string
          inserted_into_section?: boolean
          is_transparent_asset?: boolean
          model_name?: string
          negative_prompt?: string | null
          project_id?: string
          prompt?: string
          resolution?: string
          section_id?: string | null
          style_preset?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generated_images_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generated_images_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "project_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ai_preferred_model: string | null
          avatar_url: string | null
          browserless_api_key: string | null
          browserless_endpoint: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          plan: string
          theme_preference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_preferred_model?: string | null
          avatar_url?: string | null
          browserless_api_key?: string | null
          browserless_endpoint?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          plan?: string
          theme_preference?: string | null
          updated_at?: string
        }
        Update: {
          ai_preferred_model?: string | null
          avatar_url?: string | null
          browserless_api_key?: string | null
          browserless_endpoint?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          plan?: string
          theme_preference?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      project_code_files: {
        Row: {
          content: string
          created_at: string
          file_name: string
          file_type: string
          id: string
          project_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          file_name: string
          file_type: string
          id?: string
          project_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          content?: string
          created_at?: string
          file_name?: string
          file_type?: string
          id?: string
          project_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_code_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_sections: {
        Row: {
          badge_label: string | null
          bounding_box: Json | null
          computed_styles: Json | null
          created_at: string
          dom_selector: string | null
          id: string
          is_active: boolean | null
          name: string
          project_id: string
          raw_css: string | null
          raw_html: string
          section_index: number
          section_key: string
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge_label?: string | null
          bounding_box?: Json | null
          computed_styles?: Json | null
          created_at?: string
          dom_selector?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          project_id: string
          raw_css?: string | null
          raw_html?: string
          section_index: number
          section_key: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          badge_label?: string | null
          bounding_box?: Json | null
          computed_styles?: Json | null
          created_at?: string
          dom_selector?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          project_id?: string
          raw_css?: string | null
          raw_html?: string
          section_index?: number
          section_key?: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_sections_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          analysis_progress: number | null
          brand_identity: Json | null
          created_at: string
          current_device: string
          description: string | null
          elements_count: number | null
          id: string
          name: string
          pages_count: number | null
          pipeline_stage: number | null
          sections_count: number | null
          status: string
          target_url: string
          thumbnail_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_progress?: number | null
          brand_identity?: Json | null
          created_at?: string
          current_device?: string
          description?: string | null
          elements_count?: number | null
          id?: string
          name: string
          pages_count?: number | null
          pipeline_stage?: number | null
          sections_count?: number | null
          status?: string
          target_url: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          analysis_progress?: number | null
          brand_identity?: Json | null
          created_at?: string
          current_device?: string
          description?: string | null
          elements_count?: number | null
          id?: string
          name?: string
          pages_count?: number | null
          pipeline_stage?: number | null
          sections_count?: number | null
          status?: string
          target_url?: string
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scraping_runs: {
        Row: {
          created_at: string
          detected_fonts: Json | null
          dom_elements_count: number | null
          error_message: string | null
          extracted_colors: Json | null
          http_status: number | null
          id: string
          load_time_ms: number | null
          logs: Json | null
          project_id: string
          screenshot_hd_url: string | null
          screenshot_mobile_url: string | null
          status: string
          target_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detected_fonts?: Json | null
          dom_elements_count?: number | null
          error_message?: string | null
          extracted_colors?: Json | null
          http_status?: number | null
          id?: string
          load_time_ms?: number | null
          logs?: Json | null
          project_id: string
          screenshot_hd_url?: string | null
          screenshot_mobile_url?: string | null
          status?: string
          target_url: string
        }
        Update: {
          created_at?: string
          detected_fonts?: Json | null
          dom_elements_count?: number | null
          error_message?: string | null
          extracted_colors?: Json | null
          http_status?: number | null
          id?: string
          load_time_ms?: number | null
          logs?: Json | null
          project_id?: string
          screenshot_hd_url?: string | null
          screenshot_mobile_url?: string | null
          status?: string
          target_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "scraping_runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_modifications: {
        Row: {
          created_at: string
          element_type: string | null
          highlight_zone: Json | null
          id: string
          mode: string
          patched_html: string | null
          previous_html: string | null
          project_id: string
          prompt: string
          section_id: string | null
          status: string
          target_selector: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          element_type?: string | null
          highlight_zone?: Json | null
          id?: string
          mode: string
          patched_html?: string | null
          previous_html?: string | null
          project_id: string
          prompt: string
          section_id?: string | null
          status?: string
          target_selector?: string | null
        }
        Update: {
          created_at?: string
          element_type?: string | null
          highlight_zone?: Json | null
          id?: string
          mode?: string
          patched_html?: string | null
          previous_html?: string | null
          project_id?: string
          prompt?: string
          section_id?: string | null
          status?: string
          target_selector?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_modifications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "studio_modifications_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "project_sections"
            referencedColumns: ["id"]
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
          role?: Database["public"]["Enums"]["app_role"]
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const

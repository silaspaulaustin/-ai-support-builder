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
      agent_versions: {
        Row: {
          agent_id: string
          config: NonNullable<Json>
          created_at: string
          id: string
          name: string
          org_id: string
          published_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          config: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          org_id: string
          published_by?: string | null
          version: number
        }
        Update: {
          agent_id?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          org_id?: string
          published_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_versions_agent_id_org_id_fkey"
            columns: ["agent_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "agent_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          archived_at: string | null
          config: NonNullable<Json>
          created_at: string
          description: string
          id: string
          name: string
          org_id: string
          public_key: string
          published_version_id: string | null
          status: string
          updated_at: string
          use_case: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          config: NonNullable<Json>
          created_at?: string
          description?: string
          id?: string
          name: string
          org_id: string
          public_key?: string
          published_version_id?: string | null
          status?: string
          updated_at?: string
          use_case: string
        }
        Update: {
          archived_at?: string | null
          config?: NonNullable<Json>
          created_at?: string
          description?: string
          id?: string
          name?: string
          org_id?: string
          public_key?: string
          published_version_id?: string | null
          status?: string
          updated_at?: string
          use_case?: string
        }
        Relationships: [
          {
            foreignKeyName: "agents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_published_version_fkey"
            columns: ["published_version_id", "id"]
            isOneToOne: false
            referencedRelation: "agent_versions"
            referencedColumns: ["id", "agent_id"]
          },
        ]
      }
      knowledge_sources: {
        Row: {
          attempts: number
          claim_id: string | null
          claimed_at: string | null
          content: string | null
          created_at: string
          error_message: string | null
          id: string
          last_processed_at: string | null
          mime_type: string | null
          org_id: string
          size_bytes: number | null
          status: string
          storage_path: string | null
          title: string
          type: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_id?: string | null
          claimed_at?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_processed_at?: string | null
          mime_type?: string | null
          org_id: string
          size_bytes?: number | null
          status: string
          storage_path?: string | null
          title: string
          type: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          attempts?: number
          claim_id?: string | null
          claimed_at?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_processed_at?: string | null
          mime_type?: string | null
          org_id?: string
          size_bytes?: number | null
          status?: string
          storage_path?: string | null
          title?: string
          type?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_sources_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          org_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          industry: string | null
          name: string
          onboarding_completed_at: string | null
          plan: string
          timezone: string
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          industry?: string | null
          name: string
          onboarding_completed_at?: string | null
          plan?: string
          timezone?: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          industry?: string | null
          name?: string
          onboarding_completed_at?: string | null
          plan?: string
          timezone?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_knowledge_source: {
        Args: { source: string }
        Returns: {
          attempts: number
          claim_id: string | null
          claimed_at: string | null
          content: string | null
          created_at: string
          error_message: string | null
          id: string
          last_processed_at: string | null
          mime_type: string | null
          org_id: string
          size_bytes: number | null
          status: string
          storage_path: string | null
          title: string
          type: string
          updated_at: string
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "knowledge_sources"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_agent: {
        Args: {
          agent_config: Json
          agent_name: string
          agent_use_case: string
          org: string
        }
        Returns: string
      }
      create_knowledge_source: {
        Args: {
          file_mime_type?: string
          file_size_bytes?: number
          org: string
          source_content?: string
          source_title: string
          source_type: string
          source_url?: string
        }
        Returns: string
      }
      create_organization: {
        Args: { org_industry?: string; org_name: string }
        Returns: string
      }
      delete_knowledge_source: { Args: { source: string }; Returns: undefined }
      org_role: { Args: { org: string }; Returns: string }
      publish_agent: { Args: { agent: string }; Returns: number }
      queue_knowledge_source: { Args: { source: string }; Returns: undefined }
      set_agent_active: {
        Args: { active: boolean; agent: string }
        Returns: undefined
      }
      set_agent_archived: {
        Args: { agent: string; archived: boolean }
        Returns: undefined
      }
      update_knowledge_text: {
        Args: { source: string; source_content: string; source_title: string }
        Returns: undefined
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

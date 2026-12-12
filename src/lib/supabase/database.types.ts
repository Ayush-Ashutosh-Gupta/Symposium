/**
 * Database types for the Supabase project.
 *
 * These types mirror `supabase/migrations`. They are written by hand for now,
 * because generating them needs a running project:
 *
 *   npx supabase gen types typescript --project-id <ref> > src/lib/supabase/database.types.ts
 *
 * Run that command after every migration and keep the file in the commit.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EntityType =
  "observation" | "self_observation" | "connection" | "self_string";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          settings: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          settings?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          settings?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name?: string;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          is_default?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      entities: {
        Row: {
          id: string;
          user_id: string;
          workspace_id: string;
          entity_type: EntityType;
          title: string;
          summary: string | null;
          content: Json;
          stage2_content: Json | null;
          revealed_at: string | null;
          created_at: string;
          updated_at: string;
          archived_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          workspace_id: string;
          entity_type: EntityType;
          title: string;
          summary?: string | null;
          content?: Json;
          stage2_content?: Json | null;
          revealed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          archived_at?: string | null;
        };
        Update: {
          title?: string;
          summary?: string | null;
          content?: Json;
          stage2_content?: Json | null;
          revealed_at?: string | null;
          archived_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      study_sessions: {
        Row: {
          id: string;
          user_id: string;
          workspace_id: string;
          entity_id: string | null;
          seconds: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          workspace_id: string;
          entity_id?: string | null;
          seconds: number;
          created_at?: string;
        };
        Update: {
          entity_id?: string | null;
          seconds?: number;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: {
      entity_type: EntityType;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

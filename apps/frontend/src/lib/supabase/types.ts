export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      organizations: {
        Row: { id: string; name: string; created_at: string };
        Insert: { id?: string; name: string; created_at?: string };
        Update: { id?: string; name?: string; created_at?: string };
      };
      users: {
        Row: { id: string; organization_id: string; role: string; email: string };
        Insert: { id?: string; organization_id: string; role?: string; email: string };
        Update: { id?: string; organization_id?: string; role?: string; email?: string };
      };
      repositories: {
        Row: { id: string; organization_id: string; github_repo: string; branch: string; github_installation_id: string | null };
        Insert: { id?: string; organization_id: string; github_repo: string; branch?: string; github_installation_id?: string | null };
        Update: Partial<Database["public"]["Tables"]["repositories"]["Insert"]>;
      };
      tickets: {
        Row: {
          id: string;
          organization_id: string;
          title: string;
          description: string;
          priority: string;
          status: string;
          repo_id: string | null;
          repo_url: string | null;
          generated_ui_schema: Json | null;
          ai_summary: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string;
          title: string;
          description: string;
          priority?: string;
          status?: string;
          repo_id?: string | null;
          repo_url?: string | null;
          generated_ui_schema?: Json | null;
          ai_summary?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tickets"]["Insert"]>;
      };
      agent_runs: {
        Row: {
          id: string;
          ticket_id: string;
          status: string;
          reasoning: string | null;
          generated_fix: string | null;
          created_pr_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          ticket_id: string;
          status?: string;
          reasoning?: string | null;
          generated_fix?: string | null;
          created_pr_url?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["agent_runs"]["Insert"]>;
      };
      ui_generations: {
        Row: { id: string; ticket_id: string; schema_json: Json; generated_panels: Json; created_at: string };
        Insert: { id?: string; ticket_id: string; schema_json: Json; generated_panels: Json; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["ui_generations"]["Insert"]>;
      };
    };
  };
}

// Convenience types
export type Ticket = Database["public"]["Tables"]["tickets"]["Row"];
export type TicketInsert = Database["public"]["Tables"]["tickets"]["Insert"];
export type AgentRun = Database["public"]["Tables"]["agent_runs"]["Row"];
export type Repository = Database["public"]["Tables"]["repositories"]["Row"];
export type UIGeneration = Database["public"]["Tables"]["ui_generations"]["Row"];

export type TicketPriority = "low" | "medium" | "high" | "critical";
export type TicketStatus = "open" | "analyzing" | "workspace_ready" | "fix_proposed" | "pr_created" | "resolved";

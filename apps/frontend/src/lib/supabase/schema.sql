-- AgentOps Database Schema
-- Run this in your Supabase SQL editor

-- Organizations
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert a default organization for the hackathon demo
INSERT INTO organizations (id, name) VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Organization')
ON CONFLICT DO NOTHING;

-- Users (references Supabase Auth)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id),
  role TEXT DEFAULT 'engineer',
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Repositories
CREATE TABLE IF NOT EXISTS repositories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id),
  github_repo TEXT NOT NULL,
  branch TEXT DEFAULT 'main',
  github_installation_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tickets (core entity)
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) DEFAULT '00000000-0000-0000-0000-000000000001',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'analyzing', 'workspace_ready', 'fix_proposed', 'pr_created', 'resolved')),
  repo_id UUID REFERENCES repositories(id),
  generated_ui_schema JSONB,
  ai_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Agent Runs
CREATE TABLE IF NOT EXISTS agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  reasoning TEXT,
  generated_fix TEXT,
  created_pr_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- UI Generations
CREATE TABLE IF NOT EXISTS ui_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  schema_json JSONB NOT NULL,
  generated_panels JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Realtime on tickets and agent_runs
ALTER PUBLICATION supabase_realtime ADD TABLE tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE agent_runs;

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tickets_updated_at BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER agent_runs_updated_at BEFORE UPDATE ON agent_runs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Seed some demo tickets for the hackathon
INSERT INTO tickets (title, description, priority, status) VALUES
  ('Payment API returning 500 errors', 'Our Stripe integration endpoint /api/payments/charge is returning 500 errors intermittently. Stack trace shows a timeout in the webhook handler. Started after deploy at 14:32 UTC.', 'critical', 'open'),
  ('Dashboard broken on mobile devices', 'The main analytics dashboard is not rendering correctly on mobile screens under 768px. Charts overflow and the sidebar overlaps content.', 'high', 'open'),
  ('Database queries running slow', 'The product listing query is taking 8-12 seconds. Users are experiencing timeouts. PostgreSQL logs show sequential scans on the products table.', 'high', 'open')
ON CONFLICT DO NOTHING;

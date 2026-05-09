"use client";

import { useState, useEffect } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus, Zap, Clock, CheckCircle, Circle,
  ChevronRight, Search, ArrowUpRight, Github, Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase/client";
import type { Ticket, TicketPriority, TicketStatus } from "@/lib/supabase/types";

const PRIORITY_COLORS: Record<TicketPriority, string> = {
  critical: "text-red-400 bg-red-500/10 border-red-500/20",
  high: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  medium: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  low: "text-green-400 bg-green-500/10 border-green-500/20",
};

const STATUS_CONFIG: Record<TicketStatus, { label: string; icon: React.ComponentType<{className?: string}>; color: string }> = {
  open: { label: "Open", icon: Circle, color: "text-gray-400" },
  analyzing: { label: "Analyzing", icon: Clock, color: "text-blue-400" },
  workspace_ready: { label: "Workspace Ready", icon: Zap, color: "text-purple-400" },
  fix_proposed: { label: "Fix Proposed", icon: CheckCircle, color: "text-green-400" },
  pr_created: { label: "PR Created", icon: ArrowUpRight, color: "text-cyan-400" },
  resolved: { label: "Resolved", icon: CheckCircle, color: "text-green-500" },
};

// Demo tickets for when Supabase isn't configured
const DEMO_TICKETS: Ticket[] = [
  {
    id: "demo-1",
    organization_id: "00000000-0000-0000-0000-000000000001",
    title: "Payment API returning 500 errors",
    description: "Our Stripe integration endpoint /api/payments/charge is returning 500 errors intermittently. Stack trace shows a timeout in the webhook handler. Started after deploy at 14:32 UTC.",
    priority: "critical",
    status: "open",
    repo_id: null,
    repo_url: null,
    generated_ui_schema: null,
    ai_summary: null,
    created_at: new Date(Date.now() - 1000 * 60 * 23).toISOString(),
  },
  {
    id: "demo-2",
    organization_id: "00000000-0000-0000-0000-000000000001",
    title: "Dashboard broken on mobile devices",
    description: "The main analytics dashboard is not rendering correctly on mobile screens under 768px. Charts overflow and the sidebar overlaps content.",
    priority: "high",
    status: "open",
    repo_id: null,
    repo_url: null,
    generated_ui_schema: null,
    ai_summary: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: "demo-3",
    organization_id: "00000000-0000-0000-0000-000000000001",
    title: "Database query too slow — products listing",
    description: "The product listing query is taking 8-12 seconds. Users are experiencing timeouts. PostgreSQL logs show sequential scans on the products table.",
    priority: "high",
    status: "open",
    repo_id: null,
    repo_url: null,
    generated_ui_schema: null,
    ai_summary: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
];

// Persist repo URLs in localStorage keyed by ticket ID (fallback when Supabase lacks the column)
const REPO_STORE_KEY = "agentops_ticket_repos";
function saveRepoUrl(ticketId: string, url: string) {
  try {
    const stored = JSON.parse(localStorage.getItem(REPO_STORE_KEY) || "{}");
    stored[ticketId] = url;
    localStorage.setItem(REPO_STORE_KEY, JSON.stringify(stored));
  } catch { /* ignore */ }
}
function getRepoUrl(ticket: Ticket): string {
  if (ticket.repo_url) return ticket.repo_url;
  try {
    const stored = JSON.parse(localStorage.getItem(REPO_STORE_KEY) || "{}");
    return stored[ticket.id] || "";
  } catch { return ""; }
}

function formatRelativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

interface NewTicketForm {
  title: string;
  description: string;
  priority: TicketPriority;
  repoUrl: string;
}

export default function TicketsPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>(DEMO_TICKETS);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [supabaseMode, setSupabaseMode] = useState(false);
  const [form, setForm] = useState<NewTicketForm>({
    title: "",
    description: "",
    priority: "medium",
    repoUrl: "",
  });

  const isSupabaseReady = () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return !!(url && key && url !== "your_supabase_url" && url !== "https://placeholder.supabase.co" && key !== "placeholder-key" && key.length > 20);
  };

  // Try to load from Supabase
  useEffect(() => {
    if (!isSupabaseReady()) return;
    setSupabaseMode(true);

    supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) { console.warn("Supabase load error:", error.message); return; }
        if (data && data.length > 0) setTickets(data);
      });

    // Realtime subscription
    const channel = supabase
      .channel("tickets")
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, (payload) => {
        if (payload.eventType === "INSERT") {
          setTickets((prev) => [payload.new as Ticket, ...prev]);
        } else if (payload.eventType === "UPDATE") {
          setTickets((prev) => prev.map((t) => t.id === payload.new.id ? payload.new as Ticket : t));
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const createTicket = async () => {
    if (!form.title.trim() || !form.description.trim()) return;
    setCreating(true);

    try {
      let newTicket: Ticket;

      if (isSupabaseReady()) {
        // Save to Supabase
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase.from("tickets") as any)
          .insert({
            title: form.title,
            description: form.description,
            priority: form.priority,
            status: "open",
            ...(form.repoUrl ? { repo_url: form.repoUrl } : {}),
          })
          .select()
          .single();

        if (error) {
          console.error("Supabase insert error:", error);
          throw new Error(error.message);
        }
        newTicket = data as Ticket;
      } else {
        // Demo mode — local state only
        newTicket = {
          id: `demo-${Date.now()}`,
          organization_id: "00000000-0000-0000-0000-000000000001",
          title: form.title,
          description: form.description,
          priority: form.priority,
          status: "open",
          repo_id: null,
          repo_url: form.repoUrl || null,
          generated_ui_schema: null,
          ai_summary: null,
          created_at: new Date().toISOString(),
        };
        setTickets((prev) => [newTicket!, ...prev]);
      }

      // Always persist repo URL in localStorage regardless of Supabase
      if (form.repoUrl) saveRepoUrl(newTicket.id, form.repoUrl);

      setShowForm(false);
      setForm({ title: "", description: "", priority: "medium", repoUrl: "" });

      // Navigate to workspace immediately
      router.push(`/workspace/${newTicket.id}?title=${encodeURIComponent(newTicket.title)}&desc=${encodeURIComponent(newTicket.description)}&repo=${encodeURIComponent(form.repoUrl)}`);
    } finally {
      setCreating(false);
    }
  };

  const filteredTickets = tickets.filter((t) =>
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <div className="border-b border-white/5 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                <Zap className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="font-bold text-sm text-white/80">AgentOps</span>
            </Link>
            <span className="text-gray-700">/</span>
            <span className="text-sm text-gray-400">Tickets</span>
          </div>
          <Button
            size="sm"
            className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            onClick={() => setShowForm(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            New Ticket
          </Button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-3 mb-8">
          {[
            { label: "Total", value: tickets.length.toString(), color: "text-gray-300" },
            { label: "Critical", value: tickets.filter(t => t.priority === "critical").length.toString(), color: "text-red-400" },
            { label: "Open", value: tickets.filter(t => t.status === "open").length.toString(), color: "text-blue-400" },
            { label: "Resolved", value: tickets.filter(t => t.status === "resolved").length.toString(), color: "text-green-400" },
          ].map((stat, i) => (
            <div key={i} className="bg-gray-900/60 border border-white/5 rounded-xl p-4">
              <div className="text-xs text-gray-600 mb-1">{stat.label}</div>
              <div className={`text-2xl font-bold font-mono ${stat.color}`}>{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Supabase status + Search */}
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-600" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets..."
              className="w-full bg-gray-900 border border-white/5 rounded-xl pl-10 pr-4 py-2.5 text-sm text-gray-300 placeholder:text-gray-600 focus:outline-none focus:border-blue-500/40"
            />
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs flex-shrink-0 ${
            supabaseMode
              ? "bg-green-500/10 border-green-500/20 text-green-400"
              : "bg-gray-800 border-white/5 text-gray-600"
          }`}>
            <Database className="h-3 w-3" />
            {supabaseMode ? "Supabase" : "Local (demo)"}
          </div>
        </div>

        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gray-900 border border-blue-500/20 rounded-2xl p-5 mb-4"
          >
            <div className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-400" />
              Create New Ticket
            </div>
            <div className="space-y-3">
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Issue title — e.g. Payment API returning 500 errors"
                className="w-full bg-gray-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-blue-500/40"
              />
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Detailed description — what's broken, when it started, what you've tried..."
                rows={3}
                className="w-full bg-gray-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-blue-500/40 resize-none"
              />
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
                  className="w-full bg-gray-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 flex items-center gap-1.5">
                  <Github className="h-3 w-3 text-gray-400" />
                  GitHub Repository
                  <span className="text-gray-600">(optional — enables real repo scan &amp; PR creation)</span>
                </label>
                <input
                  value={form.repoUrl}
                  onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
                  placeholder="https://github.com/your-org/your-repo"
                  className="w-full bg-gray-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-blue-500/40"
                />
                {form.repoUrl && (
                  <p className="text-xs text-green-400 mt-1 flex items-center gap-1">
                    <Github className="h-3 w-3" /> Repo will be auto-scanned when workspace opens
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="ghost" size="sm" onClick={() => setShowForm(false)} className="text-gray-400">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                  onClick={createTicket}
                  disabled={creating || !form.title.trim()}
                >
                  {creating ? "Creating..." : "Create & Analyze with AI →"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Ticket list */}
        <div className="space-y-2">
          {filteredTickets.map((ticket, i) => {
            const status = STATUS_CONFIG[ticket.status as TicketStatus] || STATUS_CONFIG.open;
            const StatusIcon = status.icon;
            return (
              <motion.div
                key={ticket.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Link
                  href={`/workspace/${ticket.id}?title=${encodeURIComponent(ticket.title)}&desc=${encodeURIComponent(ticket.description)}${getRepoUrl(ticket) ? `&repo=${encodeURIComponent(getRepoUrl(ticket))}` : ""}`}
                  className="block"
                >
                  <div className="group bg-gray-900/60 border border-white/5 rounded-xl p-4 hover:border-white/10 hover:bg-gray-900 transition-all cursor-pointer">
                    <div className="flex items-start gap-3">
                      <StatusIcon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${status.color}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-medium text-sm text-white group-hover:text-blue-300 transition-colors">
                            {ticket.title}
                          </span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Badge className={`text-xs border ${PRIORITY_COLORS[ticket.priority as TicketPriority] || PRIORITY_COLORS.medium}`}>
                              {ticket.priority}
                            </Badge>
                            <ChevronRight className="h-3.5 w-3.5 text-gray-700 group-hover:text-gray-400 transition-colors" />
                          </div>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{ticket.description}</p>
                        {getRepoUrl(ticket) && (
                          <div className="flex items-center gap-1 mt-1">
                            <Github className="h-3 w-3 text-gray-600" />
                            <span className="text-xs text-gray-600 truncate max-w-xs">
                              {getRepoUrl(ticket).replace("https://github.com/", "")}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className={`text-xs ${status.color}`}>{status.label}</span>
                          <span className="text-xs text-gray-700">·</span>
                          <span className="text-xs text-gray-600">{formatRelativeTime(ticket.created_at)}</span>
                          {ticket.ai_summary && (
                            <>
                              <span className="text-xs text-gray-700">·</span>
                              <span className="text-xs text-purple-400 flex items-center gap-1">
                                <Zap className="h-2.5 w-2.5" /> AI analyzed
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>

        {filteredTickets.length === 0 && (
          <div className="text-center py-16 text-gray-600">
            <Search className="h-8 w-8 mx-auto mb-3 opacity-40" />
            <div className="text-sm">No tickets found</div>
          </div>
        )}
      </div>
    </div>
  );
}

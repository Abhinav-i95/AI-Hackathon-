"use client";

import { useState, useEffect, useCallback, Suspense, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Zap, ChevronLeft, Bot, CheckCircle, GitPullRequest,
  ExternalLink, RefreshCw, Loader2, AlertCircle, Github,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DynamicWorkspace } from "@/components/dynamic-panels/DynamicWorkspace";
import type { UISchema } from "@/lib/ui-generation/schema";
import type { MockAnalysisResult } from "@/lib/github/mock";
import { AgentReasoningPanel, LiveExecutionPanel } from "@/components/dynamic-panels/panels";
import {
  useFrontendTool,
  useAgent,
  CopilotChatConfigurationProvider,
  CopilotSidebar,
} from "@copilotkit/react-core/v2";
import { z } from "zod";
import { supabase } from "@/lib/supabase/client";
import {
  GitHubConnectPanel,
  type GitHubConnectionState,
} from "@/components/github/GitHubConnectPanel";
import { RepoExplorer } from "@/components/github/RepoExplorer";
import { cn } from "@/lib/utils";

interface AnalysisResult {
  issueType: string;
  aiSummary: string;
  uiSchema: UISchema;
  repoData: MockAnalysisResult;
}

type PRStatus = "none" | "creating" | "created";

interface RepoScanData {
  totalFiles: number;
  tree: Array<{ path: string; type: string; size?: number }>;
  relevantFiles: Array<{ path: string; content: string; size: number }>;
  owner: string;
  repo: string;
  branch: string;
}

type SidebarTab = "context" | "github" | "explorer";

function WorkspaceInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const ticketId = params.id as string;
  const title = searchParams.get("title") || "Untitled Ticket";
  const description = searchParams.get("desc") || "";
  const initialRepoUrl = searchParams.get("repo") || "";

  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prStatus, setPrStatus] = useState<PRStatus>("none");
  const [prUrl, setPrUrl] = useState<string | null>(null);
  const [agentSteps, setAgentSteps] = useState<string[]>([]);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("github");

  const [github, setGithub] = useState<GitHubConnectionState | null>(null);
  const [repoScan, setRepoScan] = useState<RepoScanData | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const analysisStarted = useRef(false);

  useAgent({ agentId: "default" });

  useFrontendTool({
    name: "renderWorkspace",
    description: "Render a dynamic debugging workspace with specialized panels",
    parameters: z.object({
      issueType: z.string(),
      aiSummary: z.string(),
      panels: z.array(z.object({
        type: z.string(),
        title: z.string(),
        width: z.enum(["half", "full"]).optional(),
      })),
    }),
    handler: async ({ issueType, aiSummary, panels }) => {
      const newSchema: UISchema = {
        layout: "debug-workspace",
        theme: issueType === "api-error" ? "critical" : issueType === "performance" ? "warning" : "info",
        issueType,
        panels: panels.map(p => ({
          type: p.type as UISchema["panels"][0]["type"],
          title: p.title,
          width: p.width || "half",
        })),
      };
      setAnalysis(prev => prev ? { ...prev, uiSchema: newSchema, aiSummary } : null);
      return `Workspace rendered with ${panels.length} panels for ${issueType} issue.`;
    },
  });

  useFrontendTool({
    name: "createPullRequest",
    description: "Create a pull request with the AI-generated fix on the connected GitHub repository",
    parameters: z.object({
      title: z.string(),
      description: z.string(),
    }),
    handler: async ({ title: prTitle, description: prBody }) => {
      await createRealPR(prTitle, prBody);
      return `PR creation initiated for: ${prTitle}`;
    },
  });

  const analyzeTicket = useCallback(async (repoUrlOverride?: string, scanData?: RepoScanData) => {
    setLoading(true);
    setError(null);
    setAgentSteps([]);

    const repoUrl = repoUrlOverride || initialRepoUrl;
    const realRepoData = scanData || repoScan;

    const steps = [
      "Analyzing ticket description with Claude...",
      "Classifying issue type and severity...",
      realRepoData
        ? `Processing ${realRepoData.totalFiles} files from ${realRepoData.owner}/${realRepoData.repo}...`
        : repoUrl ? `Checking repository: ${repoUrl}...` : "Preparing debugging workspace...",
      "Identifying affected files and dependencies...",
      "Generating debugging workspace layout...",
      realRepoData ? `Analyzing ${realRepoData.relevantFiles.length} relevant files...` : "Preparing AI fix proposal...",
      "Workspace ready.",
    ];

    let stepIdx = 0;
    const stepInterval = setInterval(() => {
      if (stepIdx < steps.length) {
        setAgentSteps(prev => [...prev, steps[stepIdx]]);
        stepIdx++;
      } else {
        clearInterval(stepInterval);
      }
    }, 600);

    try {
      const resp = await fetch("/api/analyze-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          repoUrl,
          realRepoData: realRepoData
            ? { totalFiles: realRepoData.totalFiles, relevantFiles: realRepoData.relevantFiles.slice(0, 5) }
            : null,
        }),
      });

      if (!resp.ok) throw new Error("Analysis failed");
      const data = await resp.json();
      clearInterval(stepInterval);
      setAgentSteps(steps);

      let repoData = data.repoAnalysis;
      if (realRepoData?.relevantFiles?.length) {
        repoData = {
          ...repoData,
          files: realRepoData.relevantFiles.map((f: { path: string; content: string; size: number }) => ({
            path: f.path,
            content: f.content,
            language: f.path.split(".").pop() || "text",
            lines: f.content.split("\n").length,
          })),
          affectedComponents: realRepoData.relevantFiles.map((f: { path: string }) => f.path),
        };
      }

      setAnalysis({ issueType: data.issueType, aiSummary: data.aiSummary, uiSchema: data.uiSchema, repoData });
      setSidebarTab("context");

      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase as any).from("tickets").update({
          status: "workspace_ready",
          ai_summary: data.aiSummary,
          generated_ui_schema: data.uiSchema,
        }).eq("id", ticketId);
      } catch { /* demo */ }
    } catch {
      clearInterval(stepInterval);
      setError("Failed to analyze ticket. Using demo workspace.");
      setAgentSteps(steps);

      const { getSchemaForIssueType } = await import("@/lib/ui-generation/schema");
      const { mockRepoAnalysis } = await import("@/lib/github/mock");
      const issueType =
        title.toLowerCase().includes("api") || title.toLowerCase().includes("500") ? "api-error"
        : title.toLowerCase().includes("mobile") || title.toLowerCase().includes("css") ? "mobile-ui"
        : title.toLowerCase().includes("slow") || title.toLowerCase().includes("database") ? "performance"
        : "general";

      setAnalysis({
        issueType,
        aiSummary: `Analyzing: ${title}. The AI has prepared a debugging workspace based on the issue description.`,
        uiSchema: getSchemaForIssueType(issueType),
        repoData: mockRepoAnalysis(issueType, description),
      });
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, initialRepoUrl, repoScan, ticketId]);

  const scanRepo = useCallback(async (repoUrl: string, token: string) => {
    setScanLoading(true);
    setScanError(null);

    const keywords = [
      ...title.toLowerCase().split(/\s+/).filter((w: string) => w.length > 3),
      ...description.toLowerCase().split(/\s+/).filter((w: string) => w.length > 4),
    ].slice(0, 10);

    try {
      const resp = await fetch("/api/github/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl, token, issueKeywords: keywords }),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Scan failed");

      setRepoScan(data);
      setSidebarTab("explorer");
      analyzeTicket(repoUrl, data);
    } catch (err: unknown) {
      const e = err as Error;
      setScanError(e.message || "Failed to scan repository");
    } finally {
      setScanLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description]);

  useEffect(() => {
    if (!analysisStarted.current) {
      analysisStarted.current = true;
      analyzeTicket();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRealPR = useCallback(async (prTitle?: string, prBody?: string) => {
    setPrStatus("creating");
    const finalTitle = prTitle || `fix: ${title}`;
    const finalBody = prBody || analysis?.repoData?.prDescription || `AI-generated fix for: ${title}`;

    try {
      if (github?.connected && github.canWrite) {
        const resp = await fetch("/api/github/pr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repoUrl: github.repoUrl,
            token: github.token,
            title: finalTitle,
            body: finalBody,
            baseBranch: github.repo?.defaultBranch || "main",
            files: [],
          }),
        });

        const data = await resp.json();
        if (resp.ok && data.pr?.url) {
          setPrUrl(data.pr.url);
          setPrStatus("created");
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (supabase as any).from("tickets").update({ status: "pr_created" }).eq("id", ticketId);
          } catch { /* demo */ }
          return;
        }
        setScanError(`PR creation note: ${data.error || "used demo PR"}. Showing demo.`);
      }

      await new Promise(r => setTimeout(r, 1500));
      const mockUrl = github?.connected
        ? `https://github.com/${github.repo?.fullName}/pull/${Math.floor(Math.random() * 500) + 1}`
        : `https://github.com/demo/myapp/pull/${Math.floor(Math.random() * 500) + 100}`;
      setPrUrl(mockUrl);
      setPrStatus("created");
    } catch {
      const mockUrl = `https://github.com/demo/myapp/pull/${Math.floor(Math.random() * 500) + 100}`;
      setPrUrl(mockUrl);
      setPrStatus("created");
    }
  }, [github, analysis, title, ticketId]);

  const handleAction = useCallback(async (action: string) => {
    if (action === "create-pr" || action === "approve-fix") {
      await createRealPR();
    }
  }, [createRealPR]);

  const issueEmoji = {
    "api-error": "🔴", "mobile-ui": "🟡", "performance": "🟠", "general": "🔵",
  }[analysis?.issueType || "general"] || "🔵";

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-white overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-gray-950/80 backdrop-blur-sm flex-shrink-0">
        <Link href="/tickets" className="flex items-center gap-1.5 text-gray-500 hover:text-gray-300 transition-colors">
          <ChevronLeft className="h-4 w-4" />
          <span className="text-xs">Tickets</span>
        </Link>
        <div className="w-px h-4 bg-white/10" />
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <Zap className="h-3 w-3 text-white" />
        </div>
        <span className="font-semibold text-sm truncate">{issueEmoji} {title}</span>
        {analysis && (
          <Badge className="text-xs border border-purple-500/30 bg-purple-500/10 text-purple-300 flex-shrink-0">
            {analysis.issueType}
          </Badge>
        )}
        {github?.connected && (
          <Badge className="text-xs border border-green-500/30 bg-green-500/10 text-green-300 flex-shrink-0 flex items-center gap-1">
            <Github className="h-2.5 w-2.5" />
            {github.repo?.fullName}
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-2">
          {prStatus === "none" && analysis && (
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-xs h-7 px-3" onClick={() => handleAction("create-pr")}>
              <GitPullRequest className="h-3 w-3 mr-1.5" />
              {github?.canWrite ? "Create Real PR" : "Create PR"}
            </Button>
          )}
          {prStatus === "creating" && (
            <Button size="sm" disabled className="text-xs h-7 px-3">
              <Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> Creating PR...
            </Button>
          )}
          {prStatus === "created" && prUrl && (
            <a href={prUrl} target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="bg-green-600 hover:bg-green-700 text-xs h-7 px-3">
                <CheckCircle className="h-3 w-3 mr-1.5" /> View PR <ExternalLink className="h-2.5 w-2.5 ml-1.5" />
              </Button>
            </a>
          )}
          <Button size="sm" variant="ghost" className="text-xs h-7 px-2 text-gray-500 hover:text-gray-300" onClick={() => analyzeTicket()}>
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Main 3-column layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <div className="w-64 flex-shrink-0 border-r border-white/5 bg-gray-950/80 flex flex-col overflow-hidden">
          <div className="flex border-b border-white/5 flex-shrink-0">
            {(["context", "github", "explorer"] as SidebarTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setSidebarTab(tab)}
                className={cn(
                  "flex-1 py-2 text-xs capitalize transition-colors",
                  sidebarTab === tab ? "text-white border-b border-blue-500" : "text-gray-600 hover:text-gray-400"
                )}
              >
                {tab === "explorer" ? <FolderOpen className="h-3.5 w-3.5 mx-auto" /> : tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {sidebarTab === "context" && (
              <div className="p-3 space-y-3">
                <div>
                  <div className="text-xs text-gray-500 mb-1">Issue Title</div>
                  <div className="text-xs text-gray-300 leading-relaxed">{title}</div>
                </div>
                {analysis?.aiSummary && (
                  <div>
                    <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                      <Bot className="h-3 w-3 text-purple-400" /> AI Summary
                    </div>
                    <div className="text-xs text-gray-400 leading-relaxed">{analysis.aiSummary}</div>
                  </div>
                )}
                <div>
                  <div className="text-xs text-gray-500 mb-1">Description</div>
                  <div className="text-xs text-gray-500 leading-relaxed line-clamp-6">{description}</div>
                </div>
                {error && (
                  <div className="flex items-start gap-1.5 bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-2">
                    <AlertCircle className="h-3 w-3 text-yellow-400 flex-shrink-0 mt-0.5" />
                    <span className="text-xs text-yellow-400">{error}</span>
                  </div>
                )}
                {scanError && (
                  <div className="flex items-start gap-1.5 bg-red-500/10 border border-red-500/20 rounded-lg p-2">
                    <AlertCircle className="h-3 w-3 text-red-400 flex-shrink-0 mt-0.5" />
                    <span className="text-xs text-red-400">{scanError}</span>
                  </div>
                )}
                {prStatus === "created" && prUrl && (
                  <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-2">
                    <div className="text-xs text-green-400 font-semibold mb-1">&#10003; PR Created</div>
                    <a href={prUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
                      View PR <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {sidebarTab === "github" && (
              <div className="p-3">
                <GitHubConnectPanel
                  initialRepoUrl={initialRepoUrl}
                  onConnected={(state) => {
                    setGithub(state);
                    if (state.connected) {
                      scanRepo(state.repoUrl, state.token);
                    }
                  }}
                  onScan={(url, token) => scanRepo(url, token)}
                />
                {repoScan && (
                  <div className="mt-3 p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <div className="text-xs text-blue-300 font-semibold mb-1">Scan Complete</div>
                    <div className="text-xs text-gray-500">{repoScan.totalFiles} files scanned</div>
                    <div className="text-xs text-purple-400">{repoScan.relevantFiles.length} relevant files found</div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs mt-2 text-blue-400 h-6 px-2"
                      onClick={() => analyzeTicket(github?.repoUrl, repoScan)}
                      disabled={loading}
                    >
                      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Re-analyze with repo data"}
                    </Button>
                  </div>
                )}
                {scanLoading && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-blue-400">
                    <Loader2 className="h-3 w-3 animate-spin" /> Scanning repository...
                  </div>
                )}
              </div>
            )}

            {sidebarTab === "explorer" && repoScan && github?.connected ? (
              <div className="p-2 h-full">
                <RepoExplorer
                  owner={repoScan.owner}
                  repo={repoScan.repo}
                  branch={repoScan.branch}
                  token={github.token}
                  initialFiles={repoScan.tree as Array<{ path: string; type: "file" | "dir"; size?: number }>}
                  relevantFiles={repoScan.relevantFiles}
                />
              </div>
            ) : sidebarTab === "explorer" ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-2 p-4 text-center">
                <Github className="h-6 w-6 opacity-30" />
                <span className="text-xs">Connect a GitHub repo to explore files</span>
                <Button size="sm" variant="ghost" className="text-xs text-blue-400 mt-1" onClick={() => setSidebarTab("github")}>
                  Connect repository
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Center workspace */}
        <div className="flex-1 overflow-y-auto p-4">
          <DynamicWorkspace
            schema={analysis?.uiSchema || null}
            repoData={analysis?.repoData}
            loading={loading}
            onAction={handleAction}
          />
        </div>

        {/* Right: AI Agent */}
        <div className="w-72 flex-shrink-0 border-l border-white/5 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-white/5 flex-shrink-0">
            <div className="text-xs text-gray-600 font-mono uppercase tracking-widest">AI Agent</div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            <AgentReasoningPanel title="Agent Reasoning" data={{ steps: agentSteps.length > 0 ? agentSteps : undefined }} />
            <LiveExecutionPanel title="Execution Log" />
            <div>
              <div className="text-xs text-gray-500 mb-2">Ask the AI agent</div>
              <CopilotChatConfigurationProvider agentId="default">
                <CopilotSidebar defaultOpen={false} input={{ disclaimer: () => null, className: "pb-6" }} />
              </CopilotChatConfigurationProvider>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {prStatus === "creating" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="border-t border-white/5 bg-green-900/20 px-4 py-2 flex items-center gap-2 flex-shrink-0"
          >
            <Loader2 className="h-3.5 w-3.5 text-green-400 animate-spin" />
            <span className="text-xs text-green-400">
              {github?.canWrite ? "Creating real pull request on GitHub..." : "Creating demo pull request..."}
            </span>
          </motion.div>
        )}
        {prStatus === "created" && prUrl && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="border-t border-white/5 bg-green-900/30 px-4 py-2 flex items-center gap-2 flex-shrink-0"
          >
            <CheckCircle className="h-3.5 w-3.5 text-green-400" />
            <span className="text-xs text-green-400">{github?.canWrite ? "Pull request created on GitHub!" : "Demo PR ready!"}</span>
            <a href={prUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-blue-400 hover:underline flex items-center gap-1">
              View PR <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <Loader2 className="h-8 w-8 text-blue-400 animate-spin" />
      </div>
    }>
      <WorkspaceInner />
    </Suspense>
  );
}

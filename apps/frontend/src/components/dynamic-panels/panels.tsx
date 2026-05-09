"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  FileCode,
  GitBranch,
  Play,
  Database,
  Layout,
  Palette,
  GitPullRequest,
  Shield,
  Brain,
  Zap,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Circle,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  data?: Record<string, unknown>;
  repoData?: {
    stackTrace?: string;
    files?: Array<{ path: string; content: string; language: string; lines: number }>;
    affectedComponents?: string[];
    dependencies?: Array<{ from: string; to: string }>;
    diffContent?: string;
    suggestedFix?: string;
    prDescription?: string;
    riskFactors?: {
      breakingChanges?: number;
      testCoverage?: number;
      performanceImpact?: number;
      securityRisk?: number;
    };
  };
  onAction?: (action: string, payload?: unknown) => void;
}

function PanelShell({
  icon: Icon,
  title,
  badge,
  badgeVariant = "secondary",
  accentColor = "blue",
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge?: string;
  badgeVariant?: "default" | "secondary" | "destructive" | "outline";
  accentColor?: "blue" | "red" | "yellow" | "green" | "purple" | "cyan";
  children: React.ReactNode;
}) {
  const borderColors = {
    blue: "border-blue-500/30",
    red: "border-red-500/30",
    yellow: "border-yellow-500/30",
    green: "border-green-500/30",
    purple: "border-purple-500/30",
    cyan: "border-cyan-500/30",
  };
  const iconColors = {
    blue: "text-blue-400",
    red: "text-red-400",
    yellow: "text-yellow-400",
    green: "text-green-400",
    purple: "text-purple-400",
    cyan: "text-cyan-400",
  };
  const glowColors = {
    blue: "from-blue-500/5",
    red: "from-red-500/5",
    yellow: "from-yellow-500/5",
    green: "from-green-500/5",
    purple: "from-purple-500/5",
    cyan: "from-cyan-500/5",
  };

  return (
    <div className={cn(
      "relative rounded-xl border bg-gradient-to-br to-transparent overflow-hidden h-full",
      borderColors[accentColor],
      glowColors[accentColor],
      "bg-gray-900/80 backdrop-blur-sm"
    )}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Icon className={cn("h-4 w-4", iconColors[accentColor])} />
          <span className="text-sm font-semibold text-white/90">{title}</span>
        </div>
        {badge && (
          <Badge variant={badgeVariant} className="text-xs">
            {badge}
          </Badge>
        )}
      </div>
      <div className="p-4 overflow-auto max-h-80">{children}</div>
    </div>
  );
}

// ─── STACK TRACE PANEL ────────────────────────────────────────────────────────
export function StackTracePanel({ title, repoData }: PanelProps) {
  const stackTrace = repoData?.stackTrace || `Error: Request timeout after 30000ms
    at Stripe.request (/node_modules/stripe/lib/stripe.js:187:13)
    at processTicksAndRejections (node:internal/process/task_queues:95:5)
    at POST /api/payments/charge (charge.ts:6:22)
    at NextServer.handle (next/dist/server/next-server.js:1412:45)`;

  return (
    <PanelShell icon={AlertTriangle} title={title} badge="Live" badgeVariant="destructive" accentColor="red">
      <div className="space-y-2">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-red-400 text-xs font-mono">EXCEPTION CAPTURED</span>
        </div>
        <pre className="text-xs font-mono text-gray-300 bg-black/40 rounded-lg p-3 overflow-auto whitespace-pre-wrap leading-5">
          {stackTrace}
        </pre>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div className="bg-black/30 rounded-lg p-2">
            <div className="text-xs text-gray-500">Error Type</div>
            <div className="text-xs text-red-400 font-mono">ConnectTimeoutError</div>
          </div>
          <div className="bg-black/30 rounded-lg p-2">
            <div className="text-xs text-gray-500">Frequency</div>
            <div className="text-xs text-yellow-400 font-mono">~34% of requests</div>
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

// ─── AFFECTED FILES PANEL ──────────────────────────────────────────────────────
export function AffectedFilesPanel({ title, repoData }: PanelProps) {
  const [selected, setSelected] = useState(0);
  const files = repoData?.files || [
    { path: "api/payments/charge.ts", content: "// Loading...", language: "typescript", lines: 14 },
  ];

  return (
    <PanelShell icon={FileCode} title={title} badge={`${files.length} files`} accentColor="blue">
      <div className="space-y-1">
        {files.map((file, i) => (
          <button
            key={file.path}
            onClick={() => setSelected(i)}
            className={cn(
              "w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors",
              selected === i ? "bg-blue-500/20 text-blue-300" : "text-gray-400 hover:bg-white/5"
            )}
          >
            <ChevronRight className="h-3 w-3 flex-shrink-0" />
            <span className="text-xs font-mono truncate">{file.path}</span>
            <span className="ml-auto text-xs text-gray-600">{file.lines}L</span>
          </button>
        ))}
      </div>
      {files[selected] && (
        <div className="mt-3">
          <pre className="text-xs font-mono text-gray-300 bg-black/40 rounded-lg p-3 overflow-auto whitespace-pre-wrap leading-5 max-h-36">
            {files[selected].content}
          </pre>
        </div>
      )}
    </PanelShell>
  );
}

// ─── DEPENDENCY GRAPH PANEL ───────────────────────────────────────────────────
export function DependencyGraphPanel({ title, repoData }: PanelProps) {
  const deps = repoData?.dependencies || [
    { from: "api/payments/charge.ts", to: "lib/stripe.ts" },
    { from: "api/payments/webhook.ts", to: "lib/stripe.ts" },
    { from: "lib/stripe.ts", to: "stripe (npm)" },
  ];

  return (
    <PanelShell icon={GitBranch} title={title} accentColor="purple">
      <div className="space-y-2">
        <div className="text-xs text-gray-500 mb-2">Dependency chain analysis</div>
        {deps.map((dep, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="flex items-center gap-2"
          >
            <div className="bg-blue-500/20 text-blue-300 text-xs px-2 py-1 rounded font-mono truncate max-w-[40%]">
              {dep.from.split("/").pop()}
            </div>
            <div className="flex-1 border-t border-dashed border-gray-600 relative">
              <div className="absolute top-1/2 right-0 -translate-y-1/2 w-1.5 h-1.5 bg-gray-600 rounded-full" />
            </div>
            <div className={cn(
              "text-xs px-2 py-1 rounded font-mono truncate max-w-[40%]",
              dep.to.includes("npm") ? "bg-yellow-500/20 text-yellow-300" : "bg-purple-500/20 text-purple-300"
            )}>
              {dep.to.split("/").pop()}
            </div>
          </motion.div>
        ))}
        <div className="mt-3 p-2 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="text-xs text-red-400">⚠ Critical path identified: 3 files affected</div>
        </div>
      </div>
    </PanelShell>
  );
}

// ─── API REPLAY PANEL ─────────────────────────────────────────────────────────
export function APIReplayPanel({ title }: PanelProps) {
  const [status, setStatus] = useState<"idle" | "running" | "success" | "error">("idle");

  const replay = () => {
    setStatus("running");
    setTimeout(() => setStatus(Math.random() > 0.3 ? "error" : "success"), 2000);
  };

  return (
    <PanelShell icon={Play} title={title} accentColor="cyan">
      <div className="space-y-3">
        <div className="bg-black/40 rounded-lg p-3 font-mono">
          <div className="text-xs text-gray-500">POST /api/payments/charge</div>
          <div className="text-xs text-gray-300 mt-1">{`{"amount": 2999, "customerId": "cus_demo123"}`}</div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-black/30 rounded p-2">
            <div className="text-xs text-gray-500">Latency</div>
            <div className="text-sm font-mono text-red-400">30.2s</div>
          </div>
          <div className="bg-black/30 rounded p-2">
            <div className="text-xs text-gray-500">Status</div>
            <div className="text-sm font-mono text-red-400">500</div>
          </div>
          <div className="bg-black/30 rounded p-2">
            <div className="text-xs text-gray-500">Retries</div>
            <div className="text-sm font-mono text-gray-300">0</div>
          </div>
        </div>
        <Button
          size="sm"
          className="w-full"
          onClick={replay}
          disabled={status === "running"}
          variant={status === "error" ? "destructive" : "default"}
        >
          {status === "running" ? (
            <><RefreshCw className="h-3 w-3 mr-2 animate-spin" /> Replaying...</>
          ) : status === "success" ? (
            <><Check className="h-3 w-3 mr-2" /> 200 OK (with fix)</>
          ) : status === "error" ? (
            <><AlertTriangle className="h-3 w-3 mr-2" /> 500 Error - Reproduced</>
          ) : (
            <><Play className="h-3 w-3 mr-2" /> Replay Request</>
          )}
        </Button>
      </div>
    </PanelShell>
  );
}

// ─── QUERY PROFILER PANEL ─────────────────────────────────────────────────────
export function QueryProfilerPanel({ title, repoData }: PanelProps) {
  const stackTrace = repoData?.stackTrace || "";
  const planLine = stackTrace.includes("Seq Scan") ? "Seq Scan on products (cost=0.00..45234.50)" : "Sequential scan detected";

  return (
    <PanelShell icon={Database} title={title} badge="Slow" badgeVariant="destructive" accentColor="yellow">
      <div className="space-y-3">
        <div>
          <div className="text-xs text-gray-500 mb-1">Query Execution Time</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono text-red-400 font-bold">8.4s</span>
            <span className="text-xs text-gray-500">vs 50ms target</span>
          </div>
          <Progress value={85} className="mt-2 h-1.5" />
        </div>
        <div className="bg-black/40 rounded-lg p-3">
          <div className="text-xs text-yellow-400 mb-1">Execution Plan</div>
          <pre className="text-xs font-mono text-gray-300 whitespace-pre-wrap">{planLine}</pre>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-black/30 rounded p-2">
            <div className="text-xs text-gray-500">Rows Scanned</div>
            <div className="text-sm font-mono text-red-400">245,891</div>
          </div>
          <div className="bg-black/30 rounded p-2">
            <div className="text-xs text-gray-500">Index Used</div>
            <div className="text-sm font-mono text-red-400">None</div>
          </div>
        </div>
        <div className="p-2 bg-green-500/10 border border-green-500/20 rounded-lg">
          <div className="text-xs text-green-400">💡 Recommendation: Add index on (category, created_at DESC)</div>
        </div>
      </div>
    </PanelShell>
  );
}

// ─── COMPONENT TREE PANEL ─────────────────────────────────────────────────────
export function ComponentTreePanel({ title }: PanelProps) {
  const tree = [
    { name: "Dashboard", depth: 0, issue: true },
    { name: "Sidebar", depth: 1, issue: true },
    { name: "NavMenu", depth: 2, issue: false },
    { name: "MainContent", depth: 1, issue: true },
    { name: "ChartGrid", depth: 2, issue: true },
    { name: "BarChart", depth: 3, issue: false },
  ];

  return (
    <PanelShell icon={Layout} title={title} accentColor="cyan">
      <div className="space-y-1">
        {tree.map((node, i) => (
          <div key={i} className="flex items-center gap-1" style={{ paddingLeft: node.depth * 16 }}>
            <ChevronRight className={cn("h-3 w-3 text-gray-600", node.depth === 0 && "text-gray-400")} />
            <span className={cn("text-xs font-mono", node.issue ? "text-red-300" : "text-gray-400")}>
              {node.name}
            </span>
            {node.issue && (
              <Badge variant="destructive" className="text-xs ml-auto h-4 px-1">overflow</Badge>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
        <div className="text-xs text-yellow-400">3 components with layout issues detected</div>
      </div>
    </PanelShell>
  );
}

// ─── CSS INSPECTOR PANEL ──────────────────────────────────────────────────────
export function CSSInspectorPanel({ title }: PanelProps) {
  const issues = [
    { selector: ".sidebar", property: "display", value: "flex", expected: "hidden md:flex", severity: "error" },
    { selector: ".chart-wrapper", property: "width", value: "800px", expected: "w-full", severity: "error" },
    { selector: ".main-content", property: "overflow", value: "visible", expected: "overflow-hidden", severity: "warning" },
  ];

  return (
    <PanelShell icon={Palette} title={title} accentColor="purple">
      <div className="space-y-2">
        {issues.map((issue, i) => (
          <div key={i} className="bg-black/30 rounded-lg p-2">
            <div className="flex items-center gap-2 mb-1">
              <code className="text-xs text-purple-300">{issue.selector}</code>
              <Badge variant={issue.severity === "error" ? "destructive" : "secondary"} className="text-xs h-4 px-1">
                {issue.severity}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-gray-600">Current: </span>
                <code className="text-red-400">{issue.value}</code>
              </div>
              <div>
                <span className="text-gray-600">Fix: </span>
                <code className="text-green-400">{issue.expected}</code>
              </div>
            </div>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

// ─── DIFF REVIEW PANEL ────────────────────────────────────────────────────────
export function DiffReviewPanel({ title, repoData, onAction }: PanelProps) {
  const [copied, setCopied] = useState(false);
  const diff = repoData?.diffContent || `diff --git a/file.ts b/file.ts
--- a/file.ts
+++ b/file.ts
@@ -1,3 +1,5 @@
-const old = "broken code";
+const fixed = "working code";
+const timeout = 10000;`;

  const copyDiff = () => {
    navigator.clipboard.writeText(diff);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <PanelShell icon={GitPullRequest} title={title} badge="AI Generated" accentColor="green">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="text-xs" onClick={copyDiff}>
            {copied ? <><Check className="h-3 w-3 mr-1" /> Copied</> : <><Copy className="h-3 w-3 mr-1" /> Copy Diff</>}
          </Button>
          <Button size="sm" className="text-xs bg-green-600 hover:bg-green-700" onClick={() => onAction?.("approve-fix")}>
            Approve &amp; Create PR
          </Button>
        </div>
        <pre className="text-xs font-mono bg-black/40 rounded-lg p-3 overflow-auto max-h-52 leading-5">
          {diff.split("\n").map((line, i) => (
            <span
              key={i}
              className={cn(
                "block",
                line.startsWith("+") && !line.startsWith("+++") ? "text-green-400 bg-green-500/10" : "",
                line.startsWith("-") && !line.startsWith("---") ? "text-red-400 bg-red-500/10" : "",
                line.startsWith("@@") ? "text-blue-400" : "",
                !line.startsWith("+") && !line.startsWith("-") && !line.startsWith("@@") ? "text-gray-400" : ""
              )}
            >
              {line}
            </span>
          ))}
        </pre>
      </div>
    </PanelShell>
  );
}

// ─── PR REVIEW PANEL ─────────────────────────────────────────────────────────
export function PRReviewPanel({ title, repoData, onAction }: PanelProps) {
  const prDescription = repoData?.prDescription || "AI-generated fix ready for review.";
  const lines = prDescription.split("\n");
  const heading = lines[0]?.replace("## ", "") || "Proposed Fix";
  const body = lines.slice(2).join("\n");

  return (
    <PanelShell icon={GitPullRequest} title={title} badge="Ready" accentColor="green">
      <div className="space-y-3">
        <div className="bg-black/30 rounded-lg p-3">
          <div className="text-sm font-semibold text-white mb-2">{heading}</div>
          <div className="text-xs text-gray-400 whitespace-pre-wrap leading-5">{body}</div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="bg-black/30 rounded p-2">
            <div className="text-gray-500">Changed</div>
            <div className="text-blue-400 font-mono">2 files</div>
          </div>
          <div className="bg-black/30 rounded p-2">
            <div className="text-gray-500">+Lines</div>
            <div className="text-green-400 font-mono">+17</div>
          </div>
          <div className="bg-black/30 rounded p-2">
            <div className="text-gray-500">-Lines</div>
            <div className="text-red-400 font-mono">-4</div>
          </div>
        </div>
        <Button
          className="w-full bg-green-600 hover:bg-green-700 text-sm"
          onClick={() => onAction?.("create-pr")}
        >
          <ExternalLink className="h-3.5 w-3.5 mr-2" />
          Create Pull Request
        </Button>
      </div>
    </PanelShell>
  );
}

// ─── RISK ASSESSMENT PANEL ────────────────────────────────────────────────────
export function RiskAssessmentPanel({ title, repoData }: PanelProps) {
  const rf = repoData?.riskFactors;
  const risks = [
    { label: "Breaking Changes", score: rf?.breakingChanges ?? 15 },
    { label: "Test Coverage", score: rf?.testCoverage ?? 78 },
    { label: "Performance Impact", score: rf?.performanceImpact ?? 92 },
    { label: "Security Risk", score: rf?.securityRisk ?? 5 },
  ];

  function riskColor(score: number) {
    if (score <= 20) return "text-green-400";
    if (score <= 50) return "text-yellow-400";
    return "text-red-400";
  }

  const overallRisk = (rf?.breakingChanges ?? 15) + (rf?.securityRisk ?? 5);
  const isSafe = overallRisk < 30;

  return (
    <PanelShell icon={Shield} title={title} badge="AI Analysis" accentColor="cyan">
      <div className="space-y-3">
        {risks.map((risk, i) => (
          <div key={i}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-400">{risk.label}</span>
              <span className={riskColor(risk.score)}>{risk.score}%</span>
            </div>
            <Progress value={risk.score} className="h-1.5" />
          </div>
        ))}
        <div className={cn(
          "mt-2 p-2 rounded-lg border",
          isSafe ? "bg-green-500/10 border-green-500/20" : "bg-yellow-500/10 border-yellow-500/20"
        )}>
          <div className={cn("text-xs font-semibold", isSafe ? "text-green-400" : "text-yellow-400")}>
            {isSafe ? "✓ Low risk — Safe to deploy" : "⚠ Moderate risk — Review carefully"}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">
            {repoData?.suggestedFix
              ? repoData.suggestedFix.slice(0, 90) + (repoData.suggestedFix.length > 90 ? "..." : "")
              : "No breaking changes detected in public API surface"}
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

// ─── AGENT REASONING PANEL ────────────────────────────────────────────────────
export function AgentReasoningPanel({ title, data }: PanelProps) {
  const steps = (data?.steps as string[]) || [
    "Analyzing ticket description and identifying issue type...",
    "Scanning repository structure for relevant files...",
    "Identified 3 affected files in the payment flow...",
    "Tracing error to missing timeout configuration in Stripe client...",
    "Generating fix: add timeout (10s) + retry (3x) configuration...",
    "Validating fix against existing test suite...",
    "Preparing diff and PR description...",
  ];

  return (
    <PanelShell icon={Brain} title={title} badge="Live" accentColor="purple">
      <div className="space-y-2">
        {steps.map((step, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.15 }}
            className="flex items-start gap-2"
          >
            <div className={cn(
              "w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
              i < steps.length - 1 ? "bg-purple-500/30" : "bg-purple-500 animate-pulse"
            )}>
              {i < steps.length - 1 ? (
                <Check className="h-2.5 w-2.5 text-purple-300" />
              ) : (
                <Circle className="h-2 w-2 text-white" />
              )}
            </div>
            <span className={cn("text-xs", i < steps.length - 1 ? "text-gray-400" : "text-purple-300")}>{step}</span>
          </motion.div>
        ))}
      </div>
    </PanelShell>
  );
}

// ─── LIVE EXECUTION PANEL ─────────────────────────────────────────────────────
export function LiveExecutionPanel({ title }: PanelProps) {
  const logs = [
    { time: "14:32:01", level: "info", msg: "Agent initialized for ticket analysis" },
    { time: "14:32:02", level: "info", msg: "Connecting to GitHub MCP..." },
    { time: "14:32:03", level: "info", msg: "Repository scanned: 3 relevant files found" },
    { time: "14:32:05", level: "warn", msg: "Identified missing timeout in stripe.ts:3" },
    { time: "14:32:07", level: "info", msg: "Generating fix via Claude Sonnet..." },
    { time: "14:32:09", level: "success", msg: "Fix generated — 17 lines changed across 2 files" },
    { time: "14:32:10", level: "info", msg: "UI workspace ready — awaiting user review" },
  ];

  const levelColors = {
    info: "text-blue-400",
    warn: "text-yellow-400",
    error: "text-red-400",
    success: "text-green-400",
  };

  return (
    <PanelShell icon={Terminal} title={title} badge="Live" accentColor="cyan">
      <div className="space-y-1 font-mono">
        {logs.map((log, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.1 }}
            className="flex items-start gap-2 text-xs"
          >
            <span className="text-gray-600 flex-shrink-0">{log.time}</span>
            <span className={cn("flex-shrink-0 font-semibold", levelColors[log.level as keyof typeof levelColors])}>
              [{log.level.toUpperCase()}]
            </span>
            <span className="text-gray-300">{log.msg}</span>
          </motion.div>
        ))}
        <motion.div
          animate={{ opacity: [1, 0, 1] }}
          transition={{ repeat: Infinity, duration: 1 }}
          className="flex items-center gap-1 text-xs text-green-400 mt-2"
        >
          <Zap className="h-3 w-3" />
          <span>Agent ready</span>
        </motion.div>
      </div>
    </PanelShell>
  );
}

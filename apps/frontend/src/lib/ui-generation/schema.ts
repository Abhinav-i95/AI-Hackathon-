// UI Generation Schema Types
// These define the runtime-generated UI schemas that Claude produces

export type PanelType =
  | "stack-trace"
  | "affected-files"
  | "dependency-graph"
  | "api-replay"
  | "query-profiler"
  | "component-tree"
  | "css-inspector"
  | "diff-review"
  | "pr-review"
  | "risk-assessment"
  | "agent-reasoning"
  | "live-execution";

export interface PanelSchema {
  type: PanelType;
  title: string;
  width?: "half" | "full" | "third";
  data?: Record<string, unknown>;
}

export interface UISchema {
  layout: "debug-workspace" | "analysis-workspace" | "review-workspace";
  theme?: "critical" | "warning" | "info" | "success";
  panels: PanelSchema[];
  agentSummary?: string;
  issueType?: string;
}

// Example schemas for different issue types
export function getSchemaForIssueType(issueType: string): UISchema {
  switch (issueType) {
    case "api-error":
      return {
        layout: "debug-workspace",
        theme: "critical",
        issueType: "API Error",
        panels: [
          { type: "stack-trace", title: "Error Stack Trace", width: "full" },
          { type: "affected-files", title: "Affected Files", width: "half" },
          { type: "api-replay", title: "API Replay", width: "half" },
          { type: "dependency-graph", title: "Dependency Graph", width: "half" },
          { type: "diff-review", title: "Proposed Fix", width: "half" },
          { type: "risk-assessment", title: "Risk Assessment", width: "full" },
        ],
      };
    case "mobile-ui":
      return {
        layout: "analysis-workspace",
        theme: "warning",
        issueType: "Mobile UI Bug",
        panels: [
          { type: "component-tree", title: "Component Tree", width: "half" },
          { type: "css-inspector", title: "CSS Inspector", width: "half" },
          { type: "affected-files", title: "Affected Files", width: "half" },
          { type: "diff-review", title: "CSS Fix", width: "half" },
          { type: "risk-assessment", title: "Risk Assessment", width: "full" },
        ],
      };
    case "performance":
      return {
        layout: "analysis-workspace",
        theme: "warning",
        issueType: "Performance Issue",
        panels: [
          { type: "query-profiler", title: "Query Profiler", width: "full" },
          { type: "dependency-graph", title: "Schema Graph", width: "half" },
          { type: "affected-files", title: "Affected Files", width: "half" },
          { type: "diff-review", title: "Optimized Query", width: "full" },
          { type: "risk-assessment", title: "Risk Assessment", width: "half" },
        ],
      };
    default:
      return {
        layout: "debug-workspace",
        theme: "info",
        issueType: "General Issue",
        panels: [
          { type: "affected-files", title: "Affected Files", width: "half" },
          { type: "agent-reasoning", title: "Agent Reasoning", width: "half" },
          { type: "diff-review", title: "Proposed Fix", width: "full" },
          { type: "risk-assessment", title: "Risk Assessment", width: "full" },
        ],
      };
  }
}

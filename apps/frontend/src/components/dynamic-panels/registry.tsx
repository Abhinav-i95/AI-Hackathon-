"use client";

import type { ComponentType } from "react";
import type { PanelType } from "@/lib/ui-generation/schema";
import {
  StackTracePanel,
  AffectedFilesPanel,
  DependencyGraphPanel,
  APIReplayPanel,
  QueryProfilerPanel,
  ComponentTreePanel,
  CSSInspectorPanel,
  DiffReviewPanel,
  PRReviewPanel,
  RiskAssessmentPanel,
  AgentReasoningPanel,
  LiveExecutionPanel,
} from "./panels";

interface PanelProps {
  title: string;
  data?: Record<string, unknown>;
  repoData?: Record<string, unknown>;
  onAction?: (action: string, payload?: unknown) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const panelRegistry: Record<PanelType, ComponentType<any>> = {
  "stack-trace": StackTracePanel,
  "affected-files": AffectedFilesPanel,
  "dependency-graph": DependencyGraphPanel,
  "api-replay": APIReplayPanel,
  "query-profiler": QueryProfilerPanel,
  "component-tree": ComponentTreePanel,
  "css-inspector": CSSInspectorPanel,
  "diff-review": DiffReviewPanel,
  "pr-review": PRReviewPanel,
  "risk-assessment": RiskAssessmentPanel,
  "agent-reasoning": AgentReasoningPanel,
  "live-execution": LiveExecutionPanel,
};

export function getPanelComponent(type: PanelType): ComponentType<PanelProps> | null {
  return panelRegistry[type] ?? null;
}

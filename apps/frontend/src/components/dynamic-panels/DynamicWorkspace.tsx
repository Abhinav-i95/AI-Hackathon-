"use client";

import { motion, AnimatePresence } from "motion/react";
import type { UISchema, PanelSchema } from "@/lib/ui-generation/schema";
import { getPanelComponent } from "./registry";
import { cn } from "@/lib/utils";
import type { MockAnalysisResult } from "@/lib/github/mock";
import { Loader2 } from "lucide-react";

interface DynamicWorkspaceProps {
  schema: UISchema | null;
  repoData?: MockAnalysisResult | null;
  loading?: boolean;
  onAction?: (action: string, payload?: unknown) => void;
}

type AnyRepoData = Record<string, unknown>;

const themeGradients = {
  critical: "from-red-900/20 via-gray-950 to-gray-950",
  warning: "from-yellow-900/20 via-gray-950 to-gray-950",
  info: "from-blue-900/20 via-gray-950 to-gray-950",
  success: "from-green-900/20 via-gray-950 to-gray-950",
};

export function DynamicWorkspace({ schema, repoData, loading, onAction }: DynamicWorkspaceProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-2 border-blue-500/30 animate-pulse" />
          <Loader2 className="absolute inset-0 m-auto h-8 w-8 text-blue-400 animate-spin" />
        </div>
        <div className="text-center">
          <div className="text-white font-semibold mb-1">AI Analyzing Issue</div>
          <div className="text-gray-500 text-sm">Generating debugging workspace...</div>
        </div>
        <div className="flex gap-1 mt-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.div
              key={i}
              animate={{ scaleY: [1, 2, 1] }}
              transition={{ repeat: Infinity, delay: i * 0.1, duration: 0.8 }}
              className="w-1 h-4 bg-blue-500/60 rounded-full"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!schema) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6">
        <div className="w-24 h-24 rounded-2xl border border-white/10 bg-white/5 flex items-center justify-center">
          <span className="text-4xl">🤖</span>
        </div>
        <div className="text-center max-w-xs">
          <div className="text-white text-lg font-semibold mb-2">No Ticket Selected</div>
          <div className="text-gray-500 text-sm">
            Select a ticket from the sidebar or create a new one. The AI will dynamically generate
            a custom debugging workspace for your issue.
          </div>
        </div>
      </div>
    );
  }

  const theme = schema.theme || "info";
  const bgGradient = themeGradients[theme];

  // Organize panels into rows based on widths
  const rows = buildRows(schema.panels);

  return (
    <motion.div
      key={schema.issueType}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn("min-h-full p-4 bg-gradient-to-br rounded-xl", bgGradient)}
    >
      {/* Workspace header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-2 h-2 rounded-full",
              theme === "critical" ? "bg-red-500 animate-pulse" :
              theme === "warning" ? "bg-yellow-500" :
              "bg-green-500"
            )} />
            <span className="text-xs font-mono text-gray-400 uppercase tracking-widest">
              {schema.issueType} · AI Workspace
            </span>
          </div>
        </div>
        <div className="text-xs text-gray-600">
          {schema.panels.length} panels · runtime generated
        </div>
      </div>

      {/* Dynamic panels grid */}
      <AnimatePresence mode="wait">
        <div className="space-y-4">
          {rows.map((row, rowIdx) => (
            <motion.div
              key={rowIdx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: rowIdx * 0.08 }}
              className={cn(
                "grid gap-4",
                row.length === 1 ? "grid-cols-1" :
                row.length === 2 ? "grid-cols-2" :
                "grid-cols-3"
              )}
            >
              {row.map((panel, colIdx) => {
                const Panel = getPanelComponent(panel.type);
                if (!Panel) return null;
                return (
                  <motion.div
                    key={`${rowIdx}-${colIdx}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: rowIdx * 0.08 + colIdx * 0.04 }}
                    className={cn(
                      panel.width === "full" ? "col-span-full" : ""
                    )}
                  >
                    <Panel
                      title={panel.title}
                      data={panel.data}
                      repoData={repoData as AnyRepoData | undefined}
                      onAction={onAction}
                    />
                  </motion.div>
                );
              })}
            </motion.div>
          ))}
        </div>
      </AnimatePresence>
    </motion.div>
  );
}

function buildRows(panels: PanelSchema[]): PanelSchema[][] {
  const rows: PanelSchema[][] = [];
  let currentRow: PanelSchema[] = [];

  for (const panel of panels) {
    if (panel.width === "full") {
      if (currentRow.length > 0) {
        rows.push(currentRow);
        currentRow = [];
      }
      rows.push([panel]);
    } else {
      currentRow.push(panel);
      if (currentRow.length >= 2) {
        rows.push(currentRow);
        currentRow = [];
      }
    }
  }
  if (currentRow.length > 0) rows.push(currentRow);
  return rows;
}

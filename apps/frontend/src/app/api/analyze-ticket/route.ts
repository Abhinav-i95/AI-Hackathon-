import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { UISchema } from "@/lib/ui-generation/schema";
import type { MockAnalysisResult } from "@/lib/github/mock";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(req: NextRequest) {
  const { title, description, repoUrl, realRepoData } = await req.json();

  const repoContext = realRepoData
    ? `Repository scan results (REAL DATA from ${repoUrl}):
- ${realRepoData.totalFiles} total files found
- Relevant files identified:
${realRepoData.relevantFiles
  .slice(0, 5)
  .map((f: { path: string; content: string }) => `  â€¢ ${f.path}:\n${f.content.slice(0, 400)}...`)
  .join("\n\n")}`
    : `Repository: ${repoUrl || "not connected"}`;

  const prompt = `You are an expert AI engineering assistant. Analyze this bug ticket and generate a COMPLETE debugging workspace with realistic, ticket-specific content.

Ticket Title: ${title}
Ticket Description: ${description}
${repoContext}

Generate a comprehensive debugging analysis. Base ALL content specifically on the ticket's title and description â€” do NOT use generic examples.

Available panel types: "stack-trace", "affected-files", "dependency-graph", "api-replay", "query-profiler", "component-tree", "css-inspector", "diff-review", "pr-review", "risk-assessment", "agent-reasoning", "live-execution"

Respond with ONLY valid JSON matching this exact schema:
{
  "issueType": "api-error" | "mobile-ui" | "performance" | "security" | "data-integrity" | "general",
  "aiSummary": "2-4 sentence summary mentioning specific details from the ticket",
  "uiSchema": {
    "layout": "debug-workspace",
    "theme": "critical" | "warning" | "info",
    "issueType": "human readable issue type",
    "panels": [
      { "type": "panel-type-here", "title": "Specific Panel Title", "width": "half" | "full" }
    ]
  },
  "repoAnalysis": {
    "files": [
      {
        "path": "realistic/file/path/based/on/ticket.ts",
        "content": "// Realistic code snippet with the actual bug from the ticket description\n// Include 15-25 lines of realistic code\ncode here...",
        "language": "typescript",
        "lines": 20
      }
    ],
    "stackTrace": "Realistic multi-line stack trace based on the exact error described in the ticket\n    at Method.name (file.ts:line:col)\n    ...",
    "affectedComponents": ["path/to/file1.ts", "path/to/file2.ts"],
    "dependencies": [
      { "from": "component-a", "to": "component-b" }
    ],
    "suggestedFix": "Specific, actionable fix description referencing the exact issue in the ticket",
    "diffContent": "diff --git a/file.ts b/file.ts\n--- a/file.ts\n+++ b/file.ts\n@@ -1,5 +1,8 @@\n realistic diff showing the exact fix\n-  removed line\n+  added fix line",
    "prDescription": "## Problem\nSpecific problem from the ticket\n\n## Root Cause\nRoot cause analysis\n\n## Fix\nWhat was changed and why\n\n## Testing\nHow to verify the fix",
    "riskFactors": {
      "breakingChanges": 15,
      "testCoverage": 78,
      "performanceImpact": 92,
      "securityRisk": 5
    }
  }
}

Rules:
- Select 4-6 panels most relevant to this specific issue type
- theme "critical" for crashes/500 errors, "warning" for UI/performance, "info" for general
- Make file paths realistic for the technology mentioned in the ticket
- Stack trace should match the error described
- Diff should show a realistic fix for the exact problem
- riskFactors are percentages 0-100 appropriate for this change`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 4000,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");

    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");

    const parsed = JSON.parse(jsonMatch[0]);
    const { issueType, aiSummary, uiSchema, repoAnalysis } = parsed;

    // If real repo data is provided, merge real files on top of Claude's analysis
    let finalRepoAnalysis: MockAnalysisResult = repoAnalysis;
    if (realRepoData?.relevantFiles?.length > 0) {
      finalRepoAnalysis = {
        ...repoAnalysis,
        files: realRepoData.relevantFiles.map((f: { path: string; content: string; size: number }) => ({
          path: f.path,
          content: f.content,
          language: f.path.split(".").pop() || "text",
          lines: f.content.split("\n").length,
        })),
        affectedComponents: realRepoData.relevantFiles.map((f: { path: string }) => f.path),
      };
    }

    return NextResponse.json({ issueType, aiSummary, uiSchema, repoAnalysis: finalRepoAnalysis });
  } catch (err) {
    console.error("analyze-ticket error:", err);
    // Fallback: generate basic analysis without Claude
    const { getSchemaForIssueType } = await import("@/lib/ui-generation/schema");
    const { mockRepoAnalysis } = await import("@/lib/github/mock");
    const issueType =
      title.toLowerCase().includes("api") || title.toLowerCase().includes("500") ? "api-error"
      : title.toLowerCase().includes("mobile") || title.toLowerCase().includes("css") ? "mobile-ui"
      : title.toLowerCase().includes("slow") || title.toLowerCase().includes("database") ? "performance"
      : "general";
    return NextResponse.json({
      issueType,
      aiSummary: `Analyzing: ${title}`,
      uiSchema: getSchemaForIssueType(issueType),
      repoAnalysis: mockRepoAnalysis(issueType, description),
    });
  }
}



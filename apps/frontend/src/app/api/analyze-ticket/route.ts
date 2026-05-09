import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { UISchema } from "@/lib/ui-generation/schema";
import { mockRepoAnalysis } from "@/lib/github/mock";
import type { MockAnalysisResult } from "@/lib/github/mock";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(req: NextRequest) {
  const { title, description, repoUrl, realRepoData } = await req.json();

  // Build context about real repo data if provided
  const repoContext = realRepoData
    ? `
Repository scan results (REAL DATA from ${repoUrl}):
- ${realRepoData.totalFiles} total files found
- Relevant files identified:
${realRepoData.relevantFiles
  .slice(0, 5)
  .map((f: { path: string; content: string }) =>
    `  • ${f.path}:\n${f.content.slice(0, 500)}...`
  )
  .join("\n\n")}`
    : `Repository: ${repoUrl || "not connected"}`;

  const prompt = `You are an AI engineering assistant analyzing a real software bug ticket.

Ticket Title: ${title}
Ticket Description: ${description}
${repoContext}

Based on this ticket${realRepoData ? " and the actual repository code" : ""}, determine:
1. The issue type (one of: "api-error", "mobile-ui", "performance", "security", "data-integrity", "general")
2. A detailed AI summary of the issue (2-4 sentences)${realRepoData ? " referencing specific files" : ""}
3. The most appropriate debugging workspace layout as JSON

Available panel types: "stack-trace", "affected-files", "dependency-graph", "api-replay", "query-profiler", "component-tree", "css-inspector", "diff-review", "pr-review", "risk-assessment", "agent-reasoning", "live-execution"

Respond with ONLY valid JSON:
{
  "issueType": "api-error",
  "aiSummary": "Brief summary referencing specific files if available",
  "uiSchema": {
    "layout": "debug-workspace",
    "theme": "critical",
    "issueType": "API Error",
    "panels": [
      { "type": "stack-trace", "title": "Error Stack Trace", "width": "full" },
      { "type": "affected-files", "title": "Affected Files", "width": "half" }
    ]
  }
}

Theme: "critical" = errors/crashes, "warning" = performance/UI, "info" = general.
Select 4-8 panels most relevant to this specific issue.`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");

    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");

    const parsed = JSON.parse(jsonMatch[0]);
    const { issueType, aiSummary, uiSchema } = parsed;

    // Use real repo data if available, otherwise fall back to mocks
    let repoAnalysis: MockAnalysisResult;
    if (realRepoData && realRepoData.relevantFiles?.length > 0) {
      repoAnalysis = {
        files: realRepoData.relevantFiles.map((f: { path: string; content: string; size: number }) => ({
          path: f.path,
          content: f.content,
          language: f.path.split(".").pop() || "text",
          lines: f.content.split("\n").length,
        })),
        stackTrace: mockRepoAnalysis(issueType, description).stackTrace,
        affectedComponents: realRepoData.relevantFiles.map((f: { path: string }) => f.path),
        dependencies: realRepoData.relevantFiles.slice(0, 3).map((f: { path: string }, i: number) => ({
          from: f.path,
          to: realRepoData.relevantFiles[i + 1]?.path || "external",
        })),
        suggestedFix: mockRepoAnalysis(issueType, description).suggestedFix,
        diffContent: mockRepoAnalysis(issueType, description).diffContent,
        prDescription: mockRepoAnalysis(issueType, description).prDescription,
      };
    } else {
      repoAnalysis = mockRepoAnalysis(issueType, description);
    }

    return NextResponse.json({
      issueType,
      aiSummary,
      uiSchema: uiSchema as UISchema,
      repoAnalysis,
    });
  } catch (err) {
    console.error("Failed to analyze ticket:", err);
    const fallback: UISchema = {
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

    const repoAnalysis = mockRepoAnalysis("general", description);

    return NextResponse.json({
      issueType: "general",
      aiSummary: `Analyzing issue: ${title}. The AI is investigating the root cause and preparing a debugging workspace.`,
      uiSchema: fallback,
      repoAnalysis,
    });
  }
}

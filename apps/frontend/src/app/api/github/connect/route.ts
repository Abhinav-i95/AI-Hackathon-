// POST /api/github/connect
// Validates a GitHub PAT and repo URL, returns repo metadata + permission level.
import { NextRequest, NextResponse } from "next/server";
import { createGitHubService, parseGitHubUrl } from "@/lib/github/service";

export async function POST(req: NextRequest) {
  const { repoUrl, token } = await req.json();

  if (!token || !repoUrl) {
    return NextResponse.json({ error: "repoUrl and token are required" }, { status: 400 });
  }

  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid GitHub repository URL" }, { status: 400 });
  }

  try {
    const github = createGitHubService(token);

    // Connect + validate in parallel
    const [repoInfo, access] = await Promise.all([
      github.connectRepo(repoUrl),
      github.validateAccess(parsed.owner, parsed.repo),
    ]);

    return NextResponse.json({
      success: true,
      repo: repoInfo,
      access,
      mcpUrl: `https://api.githubcopilot.com/mcp/`,
    });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    if (error.status === 404) {
      return NextResponse.json({ error: "Repository not found or no access" }, { status: 404 });
    }
    if (error.status === 401) {
      return NextResponse.json({ error: "Invalid GitHub token" }, { status: 401 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to connect repository" },
      { status: 500 }
    );
  }
}

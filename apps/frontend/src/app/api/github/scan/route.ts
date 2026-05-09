// POST /api/github/scan
// Scans a repo for relevant files based on issue keywords.
import { NextRequest, NextResponse } from "next/server";
import { createGitHubService, parseGitHubUrl } from "@/lib/github/service";

export async function POST(req: NextRequest) {
  const { repoUrl, token, issueKeywords, branch } = await req.json();

  if (!token || !repoUrl) {
    return NextResponse.json({ error: "repoUrl and token are required" }, { status: 400 });
  }

  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid GitHub repository URL" }, { status: 400 });
  }

  try {
    const github = createGitHubService(token);
    const { owner, repo } = parsed;

    // Get full file tree + find relevant files
    const [allFiles, relevantPaths] = await Promise.all([
      github.scanRepo(owner, repo, branch).then(files =>
        files.slice(0, 100).map(f => ({ path: f.path, type: f.type, size: f.size }))
      ),
      github.findRelevantFiles(owner, repo, issueKeywords || [], branch),
    ]);

    // Read content of relevant files
    const relevantFiles = await github.readRelevantFiles(owner, repo, relevantPaths, branch);

    return NextResponse.json({
      success: true,
      owner,
      repo,
      branch: branch || "main",
      totalFiles: allFiles.length,
      tree: allFiles,
      relevantFiles: relevantFiles.map(f => ({
        path: f.path,
        content: f.content.slice(0, 3000), // Cap at 3KB per file
        size: f.size,
      })),
    });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    if (error.status === 409) {
      // Empty repo
      return NextResponse.json({ success: true, totalFiles: 0, tree: [], relevantFiles: [] });
    }
    return NextResponse.json(
      { error: error.message || "Failed to scan repository" },
      { status: 500 }
    );
  }
}

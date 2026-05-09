// POST /api/github/pr
// Creates a new branch, commits the fix, and opens a PR.
import { NextRequest, NextResponse } from "next/server";
import { createGitHubService, parseGitHubUrl } from "@/lib/github/service";

export async function POST(req: NextRequest) {
  const { repoUrl, token, title, body, files, baseBranch } = await req.json();

  if (!token || !repoUrl || !title) {
    return NextResponse.json(
      { error: "repoUrl, token, and title are required" },
      { status: 400 }
    );
  }

  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid GitHub repository URL" }, { status: 400 });
  }

  try {
    const github = createGitHubService(token);
    const { owner, repo } = parsed;

    // Generate a unique branch name from the PR title
    const safeBranchName =
      "agentops/fix/" +
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 50) +
      "-" +
      Date.now().toString(36);

    const base = baseBranch || "main";

    // 1. Create a new branch
    await github.createBranch(owner, repo, safeBranchName, base);

    // 2. Commit files if provided
    let commitSha = "";
    if (files && files.length > 0) {
      commitSha = await github.commitFiles(
        owner,
        repo,
        safeBranchName,
        files,
        `fix: ${title}\n\nAI-generated fix by AgentOps`
      );
    }

    // 3. Create the PR
    const pr = await github.createPullRequest(
      owner,
      repo,
      title,
      body || `## AI-Generated Fix by AgentOps\n\n${title}\n\n---\n*This PR was created autonomously by AgentOps AI.*`,
      safeBranchName,
      base
    );

    return NextResponse.json({
      success: true,
      pr,
      branch: safeBranchName,
      commitSha,
    });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };

    // If branch creation fails due to "already exists", still try the PR
    if (error.message?.includes("already exists")) {
      return NextResponse.json(
        { error: "Branch already exists. Please try again." },
        { status: 409 }
      );
    }

    // Handle the case where the repo is empty (can't create a PR without commits)
    if (error.status === 422) {
      return NextResponse.json(
        { error: "Cannot create PR: repository may be empty or base branch does not exist." },
        { status: 422 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Failed to create pull request" },
      { status: 500 }
    );
  }
}

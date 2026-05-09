// GET /api/github/file?token=...&owner=...&repo=...&path=...&branch=...
// Reads the raw content of a single file.
import { NextRequest, NextResponse } from "next/server";
import { createGitHubService } from "@/lib/github/service";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  const owner = searchParams.get("owner");
  const repo = searchParams.get("repo");
  const path = searchParams.get("path");
  const branch = searchParams.get("branch") || undefined;

  if (!token || !owner || !repo || !path) {
    return NextResponse.json({ error: "token, owner, repo, path are required" }, { status: 400 });
  }

  try {
    const github = createGitHubService(token);
    const file = await github.readFile(owner, repo, path, branch);
    return NextResponse.json({ success: true, file });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    if (error.status === 404) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return NextResponse.json({ error: error.message || "Failed to read file" }, { status: 500 });
  }
}

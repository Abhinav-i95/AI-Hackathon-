// Core GitHub service using Octokit REST API
// This wraps the GitHub API for AgentOps repo analysis and PR creation.

import { Octokit } from "@octokit/rest";

export interface RepoInfo {
  owner: string;
  repo: string;
  fullName: string;
  defaultBranch: string;
  description: string | null;
  language: string | null;
  stars: number;
  private: boolean;
}

export interface RepoFile {
  path: string;
  type: "file" | "dir";
  size?: number;
  sha: string;
}

export interface FileContent {
  path: string;
  content: string;
  encoding: string;
  sha: string;
  size: number;
}

export interface PRCreationResult {
  number: number;
  title: string;
  url: string;
  diffUrl: string;
  state: string;
  branch: string;
}

export interface CommitFile {
  path: string;
  content: string;
  message?: string;
}

// Parse a GitHub URL into owner/repo parts
export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  try {
    // Handle: https://github.com/owner/repo, github.com/owner/repo, owner/repo
    const clean = url.replace(/^https?:\/\//, "").replace(/^github\.com\//, "").replace(/\.git$/, "").trim();
    const parts = clean.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    return null;
  }
}

export function createGitHubService(token: string) {
  const octokit = new Octokit({ auth: token });

  // Validate token and get info about a repo
  async function connectRepo(repoUrl: string): Promise<RepoInfo> {
    const parsed = parseGitHubUrl(repoUrl);
    if (!parsed) throw new Error("Invalid GitHub repository URL");

    const { owner, repo } = parsed;
    const { data } = await octokit.repos.get({ owner, repo });

    return {
      owner,
      repo,
      fullName: data.full_name,
      defaultBranch: data.default_branch,
      description: data.description,
      language: data.language ?? null,
      stars: data.stargazers_count,
      private: data.private,
    };
  }

  // List top-level + key directories of a repo
  async function scanRepo(owner: string, repo: string, branch?: string): Promise<RepoFile[]> {
    const ref = branch || "HEAD";

    // Get the full tree (recursive)
    const { data: treeData } = await octokit.git.getTree({
      owner,
      repo,
      tree_sha: ref,
      recursive: "1",
    });

    // Filter to at most 200 files, prioritizing source files
    const priorityExtensions = [".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".java", ".rs", ".css", ".json"];
    const files: RepoFile[] = treeData.tree
      .filter(item => item.type === "blob" && item.path)
      .sort((a, b) => {
        const aScore = priorityExtensions.some(ext => a.path!.endsWith(ext)) ? 1 : 0;
        const bScore = priorityExtensions.some(ext => b.path!.endsWith(ext)) ? 1 : 0;
        return bScore - aScore;
      })
      .slice(0, 200)
      .map(item => ({
        path: item.path!,
        type: "file" as const,
        size: item.size,
        sha: item.sha!,
      }));

    return files;
  }

  // Read a specific file's content
  async function readFile(owner: string, repo: string, path: string, branch?: string): Promise<FileContent> {
    const params: Parameters<typeof octokit.repos.getContent>[0] = { owner, repo, path };
    if (branch) params.ref = branch;

    const { data } = await octokit.repos.getContent(params);

    if (Array.isArray(data) || data.type !== "file") {
      throw new Error(`${path} is not a file`);
    }

    const content = Buffer.from(data.content, "base64").toString("utf-8");

    return {
      path: data.path,
      content,
      encoding: "utf-8",
      sha: data.sha,
      size: data.size,
    };
  }

  // Read multiple files that are most relevant to an issue
  async function readRelevantFiles(
    owner: string,
    repo: string,
    paths: string[],
    branch?: string
  ): Promise<FileContent[]> {
    const results: FileContent[] = [];
    // Read up to 10 files concurrently
    const batches = paths.slice(0, 10);
    await Promise.allSettled(
      batches.map(async (path) => {
        try {
          const file = await readFile(owner, repo, path, branch);
          results.push(file);
        } catch {
          // Skip unreadable files
        }
      })
    );
    return results;
  }

  // Create a new branch from the default branch
  async function createBranch(owner: string, repo: string, branchName: string, fromBranch?: string): Promise<string> {
    // Get the SHA of the base branch
    const baseRef = fromBranch || "main";
    const { data: refData } = await octokit.git.getRef({
      owner,
      repo,
      ref: `heads/${baseRef}`,
    });

    // Create new branch
    await octokit.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branchName}`,
      sha: refData.object.sha,
    });

    return refData.object.sha;
  }

  // Commit file changes to a branch
  async function commitFiles(
    owner: string,
    repo: string,
    branch: string,
    files: CommitFile[],
    commitMessage: string
  ): Promise<string> {
    // Get the current commit SHA on the branch
    const { data: refData } = await octokit.git.getRef({
      owner,
      repo,
      ref: `heads/${branch}`,
    });
    const currentCommitSha = refData.object.sha;

    // Get the current tree
    const { data: commitData } = await octokit.git.getCommit({
      owner,
      repo,
      commit_sha: currentCommitSha,
    });

    // Create blobs for each file
    const treeItems = await Promise.all(
      files.map(async (file) => {
        const { data: blob } = await octokit.git.createBlob({
          owner,
          repo,
          content: Buffer.from(file.content).toString("base64"),
          encoding: "base64",
        });
        return {
          path: file.path,
          mode: "100644" as const,
          type: "blob" as const,
          sha: blob.sha,
        };
      })
    );

    // Create a new tree
    const { data: newTree } = await octokit.git.createTree({
      owner,
      repo,
      base_tree: commitData.tree.sha,
      tree: treeItems,
    });

    // Create a new commit
    const { data: newCommit } = await octokit.git.createCommit({
      owner,
      repo,
      message: commitMessage,
      tree: newTree.sha,
      parents: [currentCommitSha],
    });

    // Update the branch reference
    await octokit.git.updateRef({
      owner,
      repo,
      ref: `heads/${branch}`,
      sha: newCommit.sha,
    });

    return newCommit.sha;
  }

  // Create a Pull Request
  async function createPullRequest(
    owner: string,
    repo: string,
    title: string,
    body: string,
    headBranch: string,
    baseBranch?: string
  ): Promise<PRCreationResult> {
    const base = baseBranch || "main";

    const { data: pr } = await octokit.pulls.create({
      owner,
      repo,
      title,
      body,
      head: headBranch,
      base,
      draft: false,
    });

    return {
      number: pr.number,
      title: pr.title,
      url: pr.html_url,
      diffUrl: pr.diff_url,
      state: pr.state,
      branch: headBranch,
    };
  }

  // Find files in a repo that are likely relevant to an issue
  async function findRelevantFiles(
    owner: string,
    repo: string,
    issueKeywords: string[],
    branch?: string
  ): Promise<string[]> {
    try {
      const files = await scanRepo(owner, repo, branch);
      const keywords = issueKeywords.map(k => k.toLowerCase());

      return files
        .filter(f => {
          const pathLower = f.path.toLowerCase();
          return keywords.some(kw => pathLower.includes(kw));
        })
        .slice(0, 8)
        .map(f => f.path);
    } catch {
      return [];
    }
  }

  // Validate a GitHub token has access to a repo
  async function validateAccess(owner: string, repo: string): Promise<{
    canRead: boolean;
    canWrite: boolean;
    isPrivate: boolean;
    login: string;
  }> {
    try {
      // Check user info
      const { data: user } = await octokit.users.getAuthenticated();
      // Check repo access
      const { data: repoData } = await octokit.repos.get({ owner, repo });

      // Check if we have push access (write)
      const canWrite = repoData.permissions?.push ?? false;

      return {
        canRead: true,
        canWrite,
        isPrivate: repoData.private,
        login: user.login,
      };
    } catch (err: unknown) {
      const error = err as { status?: number };
      if (error.status === 403 || error.status === 404) {
        return { canRead: false, canWrite: false, isPrivate: false, login: "" };
      }
      throw err;
    }
  }

  return {
    connectRepo,
    scanRepo,
    readFile,
    readRelevantFiles,
    createBranch,
    commitFiles,
    createPullRequest,
    findRelevantFiles,
    validateAccess,
    octokit,
  };
}

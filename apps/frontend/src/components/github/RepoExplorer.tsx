"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FolderOpen, FileCode, ChevronRight, ChevronDown,
  Search, Loader2, ExternalLink, Copy, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface RepoTreeFile {
  path: string;
  type: "file" | "dir";
  size?: number;
}

interface FileWithContent {
  path: string;
  content: string;
  size: number;
}

interface RepoExplorerProps {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  initialFiles?: RepoTreeFile[];
  relevantFiles?: FileWithContent[];
  onFileSelect?: (file: FileWithContent) => void;
}

const LANGUAGE_COLORS: Record<string, string> = {
  ts: "text-blue-400",
  tsx: "text-blue-400",
  js: "text-yellow-400",
  jsx: "text-yellow-400",
  py: "text-green-400",
  go: "text-cyan-400",
  rs: "text-orange-400",
  css: "text-pink-400",
  json: "text-yellow-300",
  md: "text-gray-400",
  sql: "text-purple-400",
};

function getExtension(path: string) {
  return path.split(".").pop()?.toLowerCase() || "";
}

function formatSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  return `${(bytes / 1024).toFixed(1)}KB`;
}

export function RepoExplorer({
  owner,
  repo,
  branch,
  token,
  initialFiles = [],
  relevantFiles = [],
  onFileSelect,
}: RepoExplorerProps) {
  const [search, setSearch] = useState("");
  const [selectedFile, setSelectedFile] = useState<FileWithContent | null>(null);
  const [loadingFile, setLoadingFile] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["relevant"]));
  const [copied, setCopied] = useState(false);

  const loadFile = useCallback(async (path: string) => {
    // Check if we already have it in relevantFiles
    const cached = relevantFiles.find(f => f.path === path);
    if (cached) {
      setSelectedFile(cached);
      onFileSelect?.(cached);
      return;
    }

    setLoadingFile(path);
    try {
      const params = new URLSearchParams({ token, owner, repo, path, branch });
      const resp = await fetch(`/api/github/file?${params}`);
      const data = await resp.json();
      if (data.file) {
        const file = { path: data.file.path, content: data.file.content, size: data.file.size };
        setSelectedFile(file);
        onFileSelect?.(file);
      }
    } finally {
      setLoadingFile(null);
    }
  }, [token, owner, repo, branch, relevantFiles, onFileSelect]);

  const filteredFiles = initialFiles.filter(f =>
    f.path.toLowerCase().includes(search.toLowerCase())
  );

  const toggleExpand = (key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const copyContent = () => {
    if (selectedFile) {
      navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="rounded-xl border border-blue-500/20 bg-gray-900/80 overflow-hidden h-full flex flex-col">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <FolderOpen className="h-4 w-4 text-blue-400" />
        <span className="text-sm font-semibold text-white/90">Repo Explorer</span>
        <Badge className="ml-auto text-xs border border-blue-500/20 bg-blue-500/10 text-blue-300">
          {owner}/{repo}
        </Badge>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* File tree */}
        <div className="w-48 border-r border-white/5 flex flex-col overflow-hidden">
          {/* Search */}
          <div className="p-2 border-b border-white/5">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-600" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files..."
                className="w-full bg-black/30 border border-white/5 rounded px-6 py-1 text-xs text-gray-300 placeholder:text-gray-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1">
            {/* Relevant files section */}
            {relevantFiles.length > 0 && !search && (
              <div className="mb-2">
                <button
                  onClick={() => toggleExpand("relevant")}
                  className="flex items-center gap-1 w-full px-2 py-1 text-xs text-purple-400 hover:bg-white/5 rounded"
                >
                  {expanded.has("relevant") ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  AI Relevant Files
                  <Badge className="ml-auto text-xs border-purple-500/20 bg-purple-500/10 text-purple-300 h-4 px-1">
                    {relevantFiles.length}
                  </Badge>
                </button>
                {expanded.has("relevant") && (
                  <div className="ml-2 space-y-0.5">
                    {relevantFiles.map(f => (
                      <FileRow
                        key={f.path}
                        path={f.path}
                        isSelected={selectedFile?.path === f.path}
                        isLoading={loadingFile === f.path}
                        isRelevant
                        onClick={() => loadFile(f.path)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* All files */}
            <div>
              <button
                onClick={() => toggleExpand("all")}
                className="flex items-center gap-1 w-full px-2 py-1 text-xs text-gray-500 hover:bg-white/5 rounded"
              >
                {expanded.has("all") ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                All Files
                <span className="ml-auto text-gray-700">{filteredFiles.length}</span>
              </button>
              {expanded.has("all") && (
                <div className="ml-2 space-y-0.5">
                  {filteredFiles.slice(0, 80).map(f => (
                    <FileRow
                      key={f.path}
                      path={f.path}
                      size={f.size}
                      isSelected={selectedFile?.path === f.path}
                      isLoading={loadingFile === f.path}
                      onClick={() => loadFile(f.path)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* File content viewer */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {selectedFile ? (
            <>
              <div className="flex items-center gap-2 px-3 py-2 border-b border-white/5 bg-black/20">
                <FileCode className={cn("h-3.5 w-3.5", LANGUAGE_COLORS[getExtension(selectedFile.path)] || "text-gray-400")} />
                <span className="text-xs font-mono text-gray-300 truncate flex-1">{selectedFile.path}</span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-xs text-gray-600">{formatSize(selectedFile.size)}</span>
                  <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={copyContent}>
                    {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3 text-gray-600" />}
                  </Button>
                  <a
                    href={`https://github.com/${owner}/${repo}/blob/${branch}/${selectedFile.path}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" variant="ghost" className="h-5 w-5 p-0">
                      <ExternalLink className="h-3 w-3 text-gray-600" />
                    </Button>
                  </a>
                </div>
              </div>
              <div className="flex-1 overflow-auto">
                <pre className="text-xs font-mono text-gray-300 p-3 leading-5 whitespace-pre-wrap">
                  {selectedFile.content}
                </pre>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-700 gap-2">
              <FileCode className="h-8 w-8 opacity-30" />
              <span className="text-xs">Select a file to view</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FileRow({
  path,
  size,
  isSelected,
  isLoading,
  isRelevant,
  onClick,
}: {
  path: string;
  size?: number;
  isSelected: boolean;
  isLoading: boolean;
  isRelevant?: boolean;
  onClick: () => void;
}) {
  const ext = getExtension(path);
  const filename = path.split("/").pop() || path;

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 w-full px-2 py-1 rounded text-left transition-colors",
        isSelected ? "bg-blue-500/20 text-blue-300" : "text-gray-500 hover:bg-white/5 hover:text-gray-300",
        isRelevant && !isSelected && "text-purple-400"
      )}
    >
      {isLoading ? (
        <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" />
      ) : (
        <FileCode className={cn("h-3 w-3 flex-shrink-0", LANGUAGE_COLORS[ext] || "text-gray-600")} />
      )}
      <span className="text-xs truncate flex-1">{filename}</span>
      {size && <span className="text-xs text-gray-700 flex-shrink-0">{formatSize(size)}</span>}
    </button>
  );
}

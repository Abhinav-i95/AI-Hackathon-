"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Github, Link, Check, AlertCircle, Loader2, Lock, Unlock,
  Eye, EyeOff, Star, GitBranch, Globe, ShieldCheck, ShieldX,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RepoInfo } from "@/lib/github/service";

export interface GitHubConnectionState {
  token: string;
  repoUrl: string;
  repo: RepoInfo | null;
  canWrite: boolean;
  login: string;
  connected: boolean;
}

interface GitHubConnectPanelProps {
  initialRepoUrl?: string;
  onConnected: (state: GitHubConnectionState) => void;
  onScan?: (repoUrl: string, token: string) => void;
}

export function GitHubConnectPanel({
  initialRepoUrl = "",
  onConnected,
  onScan,
}: GitHubConnectPanelProps) {
  const [repoUrl, setRepoUrl] = useState(initialRepoUrl);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [repoInfo, setRepoInfo] = useState<RepoInfo | null>(null);
  const [access, setAccess] = useState<{ canWrite: boolean; login: string } | null>(null);
  const [scanning, setScanning] = useState(false);

  const connect = useCallback(async () => {
    if (!repoUrl.trim() || !token.trim()) {
      setError("Both GitHub URL and token are required");
      return;
    }

    setStatus("connecting");
    setError(null);

    try {
      const resp = await fetch("/api/github/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: repoUrl.trim(), token: token.trim() }),
      });

      const data = await resp.json();

      if (!resp.ok) {
        setStatus("error");
        setError(data.error || "Failed to connect");
        return;
      }

      setRepoInfo(data.repo);
      setAccess(data.access);
      setStatus("connected");

      onConnected({
        token: token.trim(),
        repoUrl: repoUrl.trim(),
        repo: data.repo,
        canWrite: data.access.canWrite,
        login: data.access.login,
        connected: true,
      });
    } catch {
      setStatus("error");
      setError("Network error — check your connection");
    }
  }, [repoUrl, token, onConnected]);

  const handleScan = useCallback(async () => {
    if (!repoInfo || !onScan) return;
    setScanning(true);
    try {
      await onScan(repoUrl, token);
    } finally {
      setScanning(false);
    }
  }, [repoInfo, repoUrl, token, onScan]);

  return (
    <div className="rounded-xl border border-white/5 bg-gray-900/80 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <Github className="h-4 w-4 text-gray-400" />
        <span className="text-sm font-semibold text-white/90">GitHub Repository</span>
        {status === "connected" && (
          <Badge className="ml-auto text-xs border border-green-500/30 bg-green-500/10 text-green-300">
            <Check className="h-2.5 w-2.5 mr-1" /> Connected
          </Badge>
        )}
      </div>

      <div className="p-4 space-y-3">
        {/* Repo URL input */}
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Repository URL</label>
          <div className="relative">
            <Link className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-600" />
            <input
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value);
                setStatus("idle");
                setError(null);
              }}
              placeholder="https://github.com/owner/repo"
              disabled={status === "connected"}
              className={cn(
                "w-full bg-gray-800 border rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none transition-colors",
                status === "connected"
                  ? "border-green-500/30 text-gray-400"
                  : error
                  ? "border-red-500/30"
                  : "border-white/5 focus:border-blue-500/40"
              )}
            />
          </div>
        </div>

        {/* GitHub Token input */}
        <div>
          <label className="text-xs text-gray-500 mb-1 flex items-center gap-1 block">
            <Lock className="h-3 w-3" />
            GitHub Personal Access Token
          </label>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setStatus("idle");
                setError(null);
              }}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              disabled={status === "connected"}
              className={cn(
                "w-full bg-gray-800 border rounded-lg px-3 pr-8 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none font-mono transition-colors",
                status === "connected"
                  ? "border-green-500/30 text-gray-400"
                  : error
                  ? "border-red-500/30"
                  : "border-white/5 focus:border-blue-500/40"
              )}
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400"
            >
              {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="text-xs text-gray-600 mt-1">
            Needs <code className="text-blue-400">repo</code> scope for read/write.{" "}
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:underline"
            >
              Create one ↗
            </a>
          </div>
        </div>

        {/* Error message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
            >
              <AlertCircle className="h-3.5 w-3.5 text-red-400 flex-shrink-0" />
              <span className="text-xs text-red-400">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Connect button */}
        {status !== "connected" && (
          <Button
            size="sm"
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            onClick={connect}
            disabled={status === "connecting" || !repoUrl.trim() || !token.trim()}
          >
            {status === "connecting" ? (
              <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Connecting...</>
            ) : (
              <><Github className="h-3.5 w-3.5 mr-2" /> Connect Repository</>
            )}
          </Button>
        )}

        {/* Connected repo info */}
        <AnimatePresence>
          {status === "connected" && repoInfo && access && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-2"
            >
              {/* Repo card */}
              <div className="bg-black/30 rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono text-sm text-blue-300">{repoInfo.fullName}</div>
                    {repoInfo.description && (
                      <div className="text-xs text-gray-500 mt-0.5 line-clamp-1">{repoInfo.description}</div>
                    )}
                  </div>
                  <a
                    href={`https://github.com/${repoInfo.fullName}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-600 hover:text-gray-400"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <div className="flex items-center gap-1 text-gray-500">
                    <GitBranch className="h-3 w-3" />
                    {repoInfo.defaultBranch}
                  </div>
                  {repoInfo.language && (
                    <div className="flex items-center gap-1 text-gray-500">
                      <Globe className="h-3 w-3" />
                      {repoInfo.language}
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-gray-500">
                    <Star className="h-3 w-3" />
                    {repoInfo.stars}
                  </div>
                  <div className="flex items-center gap-1 text-gray-500">
                    {repoInfo.private ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    {repoInfo.private ? "Private" : "Public"}
                  </div>
                </div>
              </div>

              {/* Permissions */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2 py-1.5 border",
                  "border-green-500/20 bg-green-500/10 text-green-300"
                )}>
                  <ShieldCheck className="h-3 w-3" />
                  Read access
                </div>
                <div className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2 py-1.5 border",
                  access.canWrite
                    ? "border-green-500/20 bg-green-500/10 text-green-300"
                    : "border-yellow-500/20 bg-yellow-500/10 text-yellow-300"
                )}>
                  {access.canWrite ? <ShieldCheck className="h-3 w-3" /> : <ShieldX className="h-3 w-3" />}
                  {access.canWrite ? "Write access" : "Read-only"}
                </div>
              </div>

              <div className="text-xs text-gray-600 text-center">
                Authenticated as <span className="text-gray-400">@{access.login}</span>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1 text-xs"
                  variant="outline"
                  onClick={handleScan}
                  disabled={scanning}
                >
                  {scanning ? (
                    <><Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> Scanning...</>
                  ) : (
                    "Scan Repository"
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-xs text-gray-500"
                  onClick={() => {
                    setStatus("idle");
                    setRepoInfo(null);
                    setAccess(null);
                    setToken("");
                  }}
                >
                  Disconnect
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

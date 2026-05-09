"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Zap, Brain, GitPullRequest, Layers, Shield, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const demos = [
  {
    trigger: "Payment API returning 500",
    panels: ["Stack Trace", "API Replay", "Affected Files", "Diff Review"],
    color: "red",
  },
  {
    trigger: "Dashboard broken on mobile",
    panels: ["Component Tree", "CSS Inspector", "Affected Files", "Diff Review"],
    color: "yellow",
  },
  {
    trigger: "Database query too slow",
    panels: ["Query Profiler", "Execution Plan", "Schema Graph", "Index Recs"],
    color: "blue",
  },
];

const features = [
  {
    icon: Brain,
    title: "AI-Classified Issues",
    desc: "Claude analyzes every ticket and determines the exact debugging tools needed",
  },
  {
    icon: Layers,
    title: "Runtime-Generated UI",
    desc: "Zero static dashboards. Every workspace is generated fresh for your issue",
  },
  {
    icon: GitPullRequest,
    title: "Autonomous Fix & PR",
    desc: "AI proposes the fix, generates the diff, and opens the PR with one click",
  },
  {
    icon: Shield,
    title: "Risk Assessment",
    desc: "Every fix is scored for breaking changes, test coverage, and security risk",
  },
];

export default function LandingPage() {
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const activeDemo = demos[activeDemoIdx];

  const colorMap = {
    red: { border: "border-red-500/40", bg: "bg-red-500/10", text: "text-red-300", dot: "bg-red-500" },
    yellow: { border: "border-yellow-500/40", bg: "bg-yellow-500/10", text: "text-yellow-300", dot: "bg-yellow-500" },
    blue: { border: "border-blue-500/40", bg: "bg-blue-500/10", text: "text-blue-300", dot: "bg-blue-500" },
  };
  const colors = colorMap[activeDemo.color as keyof typeof colorMap];

  return (
    <div className="min-h-screen bg-gray-950 text-white overflow-hidden">
      {/* Animated grid background */}
      <div
        className="fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)",
          backgroundSize: "50px 50px",
        }}
      />

      {/* Gradient orbs */}
      <div className="fixed top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-[600px] h-[600px] rounded-full bg-purple-600/10 blur-[120px] pointer-events-none" />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight">AgentOps</span>
          <span className="ml-2 text-xs text-gray-600 font-mono bg-gray-900 px-2 py-0.5 rounded-full border border-white/5">
            BETA
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/tickets">
            <Button variant="outline" size="sm" className="border-white/10 bg-white/5 hover:bg-white/10 text-white">
              Open App
            </Button>
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-8 pt-24 pb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs px-3 py-1.5 rounded-full mb-8"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          Autonomous engineering interfaces · Powered by Claude AI
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-6xl md:text-7xl font-bold leading-[1.05] tracking-tight mb-6"
        >
          The AI decides{" "}
          <br />
          <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            what interface
          </span>
          <br />
          you need.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          AgentOps replaces static engineering dashboards with AI-generated debugging
          workspaces that adapt to every software issue in real time.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex items-center justify-center gap-4"
        >
          <Link href="/tickets">
            <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 h-12 px-8 text-base">
              Launch Workspace
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Button
            size="lg"
            variant="outline"
            className="border-white/10 bg-white/5 hover:bg-white/10 text-white h-12 px-8 text-base"
            onClick={() => {
              const el = document.getElementById("demo");
              el?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Play className="mr-2 h-4 w-4" />
            See Demo
          </Button>
        </motion.div>
      </section>

      {/* Interactive demo */}
      <section id="demo" className="relative z-10 max-w-6xl mx-auto px-8 pb-24">
        <div className="text-center mb-10">
          <div className="text-xs text-gray-500 font-mono uppercase tracking-widest mb-3">
            DYNAMIC WORKSPACE DEMO
          </div>
          <div className="text-2xl font-bold">Different issue → Different interface</div>
        </div>

        {/* Issue selector */}
        <div className="flex justify-center gap-3 mb-8 flex-wrap">
          {demos.map((demo, i) => {
            const c = colorMap[demo.color as keyof typeof colorMap];
            return (
              <button
                key={i}
                onClick={() => setActiveDemoIdx(i)}
                className={`px-4 py-2 rounded-lg border text-sm transition-all ${
                  activeDemoIdx === i
                    ? `${c.border} ${c.bg} ${c.text}`
                    : "border-white/10 text-gray-500 hover:text-gray-300"
                }`}
              >
                {demo.trigger}
              </button>
            );
          })}
        </div>

        {/* Workspace preview */}
        <motion.div
          key={activeDemoIdx}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`rounded-2xl border ${colors.border} bg-gray-900/60 backdrop-blur-sm p-6`}
        >
          <div className="flex items-center gap-3 mb-6">
            <div className={`w-2 h-2 rounded-full ${colors.dot} animate-pulse`} />
            <span className={`text-xs font-mono ${colors.text}`}>AI GENERATED WORKSPACE</span>
            <div className="ml-auto flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500/60" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <div className="w-3 h-3 rounded-full bg-green-500/60" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {activeDemo.panels.map((panel, i) => (
              <motion.div
                key={panel}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                className={`rounded-xl border ${colors.border} ${colors.bg} p-4`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                  <span className={`text-xs font-mono ${colors.text}`}>{panel}</span>
                </div>
                <div className="space-y-1">
                  {[60, 80, 45, 70].map((w, j) => (
                    <div key={j} className="h-1.5 rounded bg-white/5" style={{ width: `${w}%` }} />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          <div className="mt-4 text-center text-xs text-gray-600">
            AI classified: &quot;{activeDemo.trigger}&quot; → Generated {activeDemo.panels.length} specialized panels
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="relative z-10 max-w-6xl mx-auto px-8 pb-24">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              viewport={{ once: true }}
              className="bg-gray-900/60 border border-white/5 rounded-2xl p-5 hover:border-white/10 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center mb-3">
                <feature.icon className="h-4 w-4 text-blue-400" />
              </div>
              <div className="font-semibold text-sm mb-1">{feature.title}</div>
              <div className="text-gray-500 text-xs leading-relaxed">{feature.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 max-w-3xl mx-auto px-8 pb-24 text-center">
        <div className="bg-gradient-to-br from-blue-600/10 to-purple-600/10 border border-white/5 rounded-3xl p-12">
          <div className="text-3xl font-bold mb-4">Stop debugging blind.</div>
          <div className="text-gray-400 mb-8">
            Let the AI generate the exact workspace you need for every issue.
          </div>
          <Link href="/tickets">
            <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 h-12 px-10 text-base">
              Launch AgentOps
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

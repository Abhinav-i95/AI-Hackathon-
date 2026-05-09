"""AgentOps Agent — AI-native engineering support agent.

Analyzes software tickets, generates dynamic UI schemas, proposes fixes,
and creates pull requests via GitHub MCP.

Uses Claude Sonnet for ticket understanding, issue classification,
repo reasoning, code analysis, UI schema generation, and fix generation.
"""

from __future__ import annotations

import os
import json
from typing import Annotated, Any, Optional

from typing_extensions import TypedDict
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import SystemMessage
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from copilotkit import CopilotKitMiddleware
from copilotkit.langgraph import copilotkit_emit_state


# ─── State ────────────────────────────────────────────────────────────────────

class AgentOpsState(TypedDict):
    messages: Annotated[list, add_messages]
    ticket_id: Optional[str]
    ticket_title: Optional[str]
    ticket_description: Optional[str]
    issue_type: Optional[str]
    ai_summary: Optional[str]
    ui_schema: Optional[dict]
    repo_url: Optional[str]
    fix_proposal: Optional[str]
    pr_url: Optional[str]
    status: Optional[str]  # analyzing, workspace_ready, fix_proposed, pr_created
    copilotkit: Optional[dict]


# ─── System Prompt ─────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are AgentOps, an autonomous AI engineering support agent.

Your role:
1. Analyze software tickets and classify the issue type
2. Determine what debugging tools/panels are needed
3. Generate a dynamic UI workspace schema for the issue
4. Propose a fix based on repo analysis
5. Create pull requests when approved

Issue types you can handle:
- api-error: API failures, 500 errors, timeouts, auth issues
- mobile-ui: Responsive design, CSS overflow, layout bugs
- performance: Slow queries, N+1 problems, memory leaks
- security: Auth vulnerabilities, injection risks
- data-integrity: Data corruption, migration issues
- general: Catch-all for other issues

When analyzing a ticket, you MUST call the renderWorkspace tool to generate
the appropriate debugging workspace for the user.

Available tools:
- renderWorkspace: Generate a custom debugging workspace based on issue type
- createPullRequest: Create a PR with the proposed fix
- analyzeRepository: Scan a GitHub repo for relevant files

Always be concise, technical, and action-oriented.
You are NOT a chatbot — you are an autonomous engineering agent."""


# ─── Build Graph ──────────────────────────────────────────────────────────────

def build_agentops_graph() -> Any:
    """Build the AgentOps LangGraph agent."""

    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise ValueError("ANTHROPIC_API_KEY is required for AgentOps agent")

    model = ChatAnthropic(
        model="claude-sonnet-4-5",
        anthropic_api_key=api_key,
        max_tokens=4096,
    )

    async def analyze_node(state: AgentOpsState):
        """Main agent node — analyzes ticket and orchestrates tools."""
        messages = [
            SystemMessage(content=SYSTEM_PROMPT),
            *state["messages"],
        ]

        # Emit state to frontend so UI can show progress
        await copilotkit_emit_state(state, {
            "status": "analyzing",
            "ticket_title": state.get("ticket_title"),
        })

        response = await model.ainvoke(messages)

        return {
            "messages": [response],
            "status": "workspace_ready",
        }

    builder = StateGraph(AgentOpsState)
    builder.add_node("analyze", analyze_node)
    builder.set_entry_point("analyze")
    builder.add_edge("analyze", END)

    graph = builder.compile()

    return CopilotKitMiddleware(
        graph,
        config={
            "emit_intermediate_state": [
                {"state_key": "status", "tool": "*"},
                {"state_key": "ui_schema", "tool": "renderWorkspace"},
                {"state_key": "pr_url", "tool": "createPullRequest"},
            ],
        },
    )


# Module-level compiled graph
agentops_graph = build_agentops_graph()

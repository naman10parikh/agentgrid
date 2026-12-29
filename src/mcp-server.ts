#!/usr/bin/env node

/**
 * AgentGrid MCP Server
 *
 * Exposes AgentGrid operations as MCP tools so other Claude Code sessions
 * can interact with grids programmatically.
 *
 * Usage:
 *   claude mcp add --transport stdio agentgrid -- npx -y -p github:naman10parikh/agentgrid agentgrid-mcp
 *   OR
 *   node dist/mcp-server.js
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PRESETS_DIR, SESSIONS_DIR, CONFIG_DIR } from "./lib/constants.js";

// MCP protocol types (inline to avoid dependency)
interface McpRequest {
  jsonrpc: "2.0";
  id: number | string;
  method: string;
  params?: Record<string, unknown>;
}

interface McpResponse {
  jsonrpc: "2.0";
  /** Null when the line was no request, so there is no id to answer under */
  id: number | string | null;
  result?: unknown;
  error?: { code: number; message: string };
}

interface Tool {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, { type: string; description: string; default?: unknown }>;
    required?: string[];
  };
}

// Tool definitions
const TOOLS: Tool[] = [
  {
    name: "grid_create",
    description:
      "Create an NxM grid of AI coding agents. Example: 2x3 creates 6 panes.",
    inputSchema: {
      type: "object" as const,
      properties: {
        size: {
          type: "string",
          description: 'Grid dimensions, e.g. "2x3", "3x2", "4x1"',
        },
        agent: {
          type: "string",
          description: 'Agent CLI to use (default: "claude")',
          default: "claude",
        },
        model: {
          type: "string",
          description:
            "Model, e.g. opus. Claude only; a --model already in agent wins",
        },
        effort: {
          type: "string",
          description:
            "Effort level: low, medium, high, max (default: max). Claude only; an --effort already in agent wins",
        },
      },
      required: ["size"],
    },
  },
  {
    name: "grid_status",
    description:
      "Get status of all panes in the current grid. Returns pane IDs, labels, statuses, and commands.",
    inputSchema: {
      type: "object" as const,
      properties: {
        json: {
          type: "boolean",
          description: "Return machine-readable JSON output",
          default: true,
        },
      },
    },
  },
  {
    name: "grid_broadcast",
    description: "Send a message to ALL panes in the grid simultaneously.",
    inputSchema: {
      type: "object" as const,
      properties: {
        message: { type: "string", description: "Message to broadcast" },
      },
      required: ["message"],
    },
  },
  {
    name: "grid_kill",
    description: "Kill all panes except one (clean slate).",
    inputSchema: { type: "object" as const, properties: {} },
  },
  {
    name: "pane_send",
    description:
      "Send a message to a specific pane by ID, ref, index, or label name.",
    inputSchema: {
      type: "object" as const,
      properties: {
        pane: {
          type: "string",
          description:
            "Pane ID (%123), ref from grid_status, index in the current window, or exact label",
        },
        message: { type: "string", description: "Message to send" },
      },
      required: ["pane", "message"],
    },
  },
  {
    name: "pane_read",
    description:
      "Read what a specific pane shows on its screen now (not its scrollback).",
    inputSchema: {
      type: "object" as const,
      properties: {
        pane: {
          type: "string",
          description:
            "Pane ID (%123), ref from grid_status, index in the current window, or exact label",
        },
        lines: {
          type: "number",
          description:
            "Most lines to return, counted from the bottom of the screen (default: 50)",
          default: 50,
        },
      },
      required: ["pane"],
    },
  },
  {
    name: "pane_rename",
    description: "Rename a pane (set its label).",
    inputSchema: {
      type: "object" as const,
      properties: {
        pane: { type: "string", description: "Pane ID or index" },
        name: { type: "string", description: "New label for the pane" },
      },
      required: ["pane", "name"],
    },
  },
  {
    name: "pane_add",
    description: "Add a new pane to the grid.",
    inputSchema: {
      type: "object" as const,
      properties: {
        direction: {
          type: "string",
          description: 'Split direction: "right" or "down"',
          default: "right",
        },
        agent: {
          type: "string",
          description: 'Agent to launch (default: "claude")',
          default: "claude",
        },
      },
    },
  },
  {
    name: "preset_list",
    description: "List all saved grid presets.",
    inputSchema: { type: "object" as const, properties: {} },
  },
  {
    name: "preset_load",
    description: "Load and launch a saved preset by name.",
    inputSchema: {
      type: "object" as const,
      properties: {
        name: { type: "string", description: "Preset name" },
      },
      required: ["name"],
    },
  },
  {
    name: "session_save",
    description:
      "Save the current grid layout, pane names, and state for later restoration.",
    inputSchema: {
      type: "object" as const,
      properties: {
        name: {
          type: "string",
          description: "Session name (auto-generated if omitted)",
        },
      },
    },
  },
  {
    name: "session_restore",
    description: "Restore a previously saved grid session.",
    inputSchema: {
      type: "object" as const,
      properties: {
        name: { type: "string", description: "Session name to restore" },
      },
      required: ["name"],
    },
  },
  {
    name: "pane_inject",
    description: "Inject a file or long prompt into a specific pane.",
    inputSchema: {
      type: "object" as const,
      properties: {
        pane: {
          type: "string",
          description:
            "Pane ID (%123), ref from grid_status, index in the current window, or exact label",
        },
        file: { type: "string", description: "File path to inject" },
        message: {
          type: "string",
          description: "Message text (alternative to file)",
        },
      },
      required: ["pane"],
    },
  },
  {
    name: "grid_equalize",
    description: "Even out all pane sizes in the grid.",
    inputSchema: { type: "object" as const, properties: {} },
  },
  {
    name: "grid_dashboard",
    description:
      "Get a one-time text summary of every pane and its status.",
    inputSchema: { type: "object" as const, properties: {} },
  },
];

// Without this check a missing message is typed into the pane as the word "undefined", and an object as
// "[object Object]".
function argumentError(tool: Tool, args: Record<string, unknown>): string | null {
  for (const [name, { type }] of Object.entries(tool.inputSchema.properties)) {
    const value = args[name] ?? null;
    if (value === null) {
      if (tool.inputSchema.required?.includes(name)) return `${name} is missing`;
    } else if (type === "string" && typeof value !== "string" && typeof value !== "number") {
      return `${name} must be text`;
    }
  }
  return null;
}

// Arguments go to the CLI as an array (execFileSync, no shell), so text from a tool call
// (a message, a pane name, a file path) can never be run as a shell command on the host.
function runAgentgrid(args: string[]): string {
  try {
    const result = execFileSync("agentgrid", args, {
      encoding: "utf-8",
      timeout: 30000,
      env: { ...process.env },
    });
    return result.trim();
  } catch (err: unknown) {
    const error = err as { stderr?: string; message?: string };
    throw new Error(`ERROR: ${error.stderr || error.message || "Unknown error"}`);
  }
}

// The script pastes a session name into Python source and into a file path, so these characters must not reach it.
const BAD_SESSION_NAME = /["'\\/{}]|\p{Cc}/u;
const BAD_SESSION_NAME_ERROR =
  "ERROR: a session name cannot hold quotes, slashes, backslashes, braces or control characters.";

function handleToolCall(
  name: string,
  args: Record<string, unknown>,
): { content: Array<{ type: string; text: string }>; isError?: boolean } {
  let result: string;

  switch (name) {
    case "grid_create": {
      const size = args["size"] as string;
      const agent = (args["agent"] as string) ?? "claude";
      // The bash grid command takes the agent as one string and ignores extra arguments, so the flags go inside it.
      // Each pane's shell reads that string, so only safe characters get in.
      const model = String(args["model"] ?? "");
      const effort = String(args["effort"] ?? "");
      if ((model || effort) && agent.split(" ")[0] !== "claude") {
        result =
          "ERROR: model and effort work only with claude. Put another agent's own flags in agent.";
      } else if (
        !/^(\w[\w.:/@[\]-]*)?$/.test(model) ||
        !/^[a-z]*$/.test(effort)
      ) {
        result = "ERROR: model or effort holds a character that is not allowed.";
      } else {
        const modelFlag =
          model && !agent.includes("--model") ? ` --model '${model}'` : "";
        const effortFlag =
          effort && !agent.includes("--effort") ? ` --effort ${effort}` : "";
        result = runAgentgrid(["grid", size, agent + modelFlag + effortFlag]);
      }
      break;
    }

    case "grid_status": {
      result = runAgentgrid(["status", "--json"]);
      break;
    }

    case "grid_broadcast": {
      const message = args["message"] as string;
      result = runAgentgrid(["broadcast", message]);
      break;
    }

    case "grid_kill": {
      result = runAgentgrid(["kill"]);
      break;
    }

    case "pane_send": {
      const pane = args["pane"] as string;
      const msg = args["message"] as string;
      // After "--", a message that starts with a dash is text, not an option.
      result = runAgentgrid(["send", "--", pane, msg]);
      break;
    }

    case "pane_read": {
      const pane = args["pane"] as string;
      const lines = (args["lines"] as number) ?? 50;
      result = runAgentgrid(["read", pane, "-n", String(lines)]);
      break;
    }

    case "pane_rename": {
      const pane = args["pane"] as string;
      const newName = args["name"] as string;
      if (!pane) {
        result = "ERROR: pane is empty";
        break;
      }
      // tmux reads a bare "5" as window 5 when there is no pane 5. "@1.5" can only mean pane 5 of window @1.
      // Use tmux directly for non-current pane naming
      try {
        let target = pane;
        if (!/^%\d+$|:\d*\.\d+$/.test(pane)) {
          // "This window" is the one this server runs in. tmux's own ":" is the one the person is looking at.
          const own = process.env["TMUX_PANE"];
          const windowId = own
            ? execFileSync("tmux", ["display-message", "-p", "-t", own, "#{window_id}"], { encoding: "utf-8" }).trim()
            : ":";
          if (!windowId) throw new Error("could not tell which window this server runs in");
          target = `${windowId}.${pane}`;
        }
        execFileSync("tmux", ["set-option", "-p", "-t", target, "@pane_label", newName], {
          encoding: "utf-8",
        });
        result = `Renamed pane ${pane} to "${newName}"`;
      } catch (err: unknown) {
        // Never fall back to "agentgrid name": it renames the current pane, not the one asked for.
        const error = err as { stderr?: string; message?: string };
        result = `ERROR: ${error.stderr || error.message || "Unknown error"}`;
      }
      break;
    }

    case "pane_add": {
      // This tool used to offer "below"; the script's word is "down".
      const direction = (args["direction"] as string) ?? "right";
      const dir = direction === "below" ? "down" : direction;
      const agent = (args["agent"] as string) ?? "claude";
      result = runAgentgrid(["add", dir, agent]);
      break;
    }

    case "preset_list": {
      result = runAgentgrid(["preset", "list"]);
      break;
    }

    case "preset_load": {
      const presetName = args["name"] as string;
      result = runAgentgrid(["launch", presetName]);
      break;
    }

    case "session_save": {
      // With no name the script saves over "default" each time, so make a new name here. The script prints it back.
      const sessionName =
        (args["name"] as string | undefined) ||
        `session-${new Date().toISOString().replace(/[:.]/g, "-")}`;
      result = BAD_SESSION_NAME.test(sessionName)
        ? BAD_SESSION_NAME_ERROR
        : runAgentgrid(["save", sessionName]);
      break;
    }

    case "session_restore": {
      const restoreName = args["name"] as string;
      result = BAD_SESSION_NAME.test(restoreName)
        ? BAD_SESSION_NAME_ERROR
        : runAgentgrid(["restore", restoreName]);
      break;
    }

    case "pane_inject": {
      const targetPane = args["pane"] as string;
      if (args["file"]) {
        result = runAgentgrid(["inject", targetPane, "--file", String(args["file"])]);
      } else if (args["message"]) {
        const injectMsg = args["message"] as string;
        result = runAgentgrid(["inject", targetPane, "--message", injectMsg]);
      } else {
        result = "ERROR: Must provide either 'file' or 'message' parameter";
      }
      break;
    }

    case "grid_equalize": {
      result = runAgentgrid(["equalize"]);
      break;
    }

    case "grid_dashboard": {
      result = runAgentgrid(["status"]);
      break;
    }

    default:
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
  }

  // A pane's own screen can start with "ERROR: " too; a failed read throws in runAgentgrid instead.
  const failed = name !== "pane_read" && result.startsWith("ERROR: ");
  return {
    content: [{ type: "text", text: result }],
    ...(failed ? { isError: true } : {}),
  };
}

// ─── MCP stdio transport ───

let buffer = "";

process.stdin.setEncoding("utf-8");
process.stdin.on("data", (chunk: string) => {
  buffer += chunk;

  // Process complete JSON-RPC messages (newline-delimited)
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const response = answerLine(trimmed);
    if (response) {
      const { id, ...rest } = response;
      const idText = typeof id === "number" ? numberAsWritten(trimmed, id) : JSON.stringify(id);
      process.stdout.write(`{"id":${idText},${JSON.stringify(rest).slice(1)}\n`);
    }
  }
});

/** A request's id with the digits the client wrote: JSON.parse rounds a number above 2^53. */
function numberAsWritten(line: string, id: number): string {
  if (Number.isSafeInteger(id)) return String(id);
  // Every number outside a string becomes a string, so parsing again keeps its digits.
  const quoted = line.replace(/"(?:[^"\\]|\\.)*"|-?\d[\d.eE+-]*/g, (part) => (part[0] === '"' ? part : `"${part}"`));
  return (JSON.parse(quoted) as { id: string }).id;
}

/** The answer to one line from the client, or null for a notification: it has no id and gets no answer. */
function answerLine(line: string): McpResponse | null {
  let message: Partial<McpRequest> | null;
  try {
    message = JSON.parse(line);
  } catch {
    return { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } };
  }
  const { id, method, params } = message ?? {};
  if (typeof method !== "string" || !["string", "number", "undefined"].includes(typeof id)) {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } };
  }
  return id === undefined ? null : handleRequest({ jsonrpc: "2.0", id, method, params });
}

function handleRequest(request: McpRequest): McpResponse {
  switch (request.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: {
            tools: {},
          },
          serverInfo: {
            name: "agentgrid",
            version: "2.0.0",
          },
        },
      };

    case "tools/list":
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: { tools: TOOLS },
      };

    case "tools/call": {
      const params = request.params as
        | { name?: unknown; arguments?: Record<string, unknown> }
        | null
        | undefined;
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) {
        return {
          jsonrpc: "2.0",
          id: request.id,
          error: { code: -32602, message: `Unknown tool: ${JSON.stringify(params?.name)}` },
        };
      }
      const args = params?.arguments ?? {};
      let toolResult: ReturnType<typeof handleToolCall>;
      try {
        const problem = argumentError(tool, args);
        if (problem) throw new Error(`ERROR: ${problem}`);
        toolResult = handleToolCall(tool.name, args);
      } catch (err: unknown) {
        const text = err instanceof Error ? err.message : String(err);
        toolResult = { content: [{ type: "text", text }], isError: true };
      }
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: toolResult,
      };
    }

    case "ping":
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {},
      };

    default:
      return {
        jsonrpc: "2.0",
        id: request.id,
        error: { code: -32601, message: `Unknown method: ${request.method}` },
      };
  }
}

// Signal readiness
process.stderr.write("[agentgrid-mcp] Server started. 15 tools available.\n");

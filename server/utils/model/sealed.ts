// The `server` tools work outside the seal, so each checks what it is given.
export interface SealedRun {
  folders: string[];
  room: string;
  server: { tools: string[]; url: string };
}

const NAME = "sidecar";
const TOOLS = ["Read", "Glob", "Grep", "Bash"];

const settings = ({ folders }: SealedRun): object => ({
  permissions: { blockReadsOutsideWorkingDirectories: true },
  sandbox: {
    allowUnsandboxedCommands: false,
    autoAllowBashIfSandboxed: true,
    enabled: true,
    failIfUnavailable: true,
    filesystem: { denyWrite: folders },
    network: { strictAllowlist: true },
  },
});

// Restricted mode reads none of the user's setup, as safe mode does, but safe mode would drop Sidecar's own tools too.
const flags = ({ folders, server: { tools, url } }: SealedRun): string[] => [
  "--restricted",
  "--permission-mode",
  "dontAsk",
  "--tools",
  TOOLS.join(","),
  "--allowedTools",
  tools.map((tool) => `mcp__${NAME}__${tool}`).join(","),
  "--mcp-config",
  JSON.stringify({ mcpServers: { [NAME]: { type: "http", url } } }),
  ...folders.flatMap((folder) => ["--add-dir", folder]),
];

const toolOf = (name: string): string => name.replace(`mcp__${NAME}__`, "");

export const Sealed = { flags, settings, toolOf };

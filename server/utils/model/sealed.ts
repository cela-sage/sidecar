export interface SealedRun {
  /** What it may read and never change. */
  folders: string[];
  /** The one folder it may write in, which is where it runs. */
  room: string;
  /** Tools of Sidecar's own, which work outside the seal and so check what they are given. */
  server: { tools: string[]; url: string };
}

const NAME = "sidecar";
const TOOLS = ["Read", "Glob", "Grep", "Bash"];

/** Claude Code's own seal: its file tools and its commands reach the folders and the room, nothing else of the user's, and no network. */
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

/** The name a tool goes by in what the run says, without the server it is on. */
const toolOf = (name: string): string => name.replace(`mcp__${NAME}__`, "");

/** A run with hands, for work in folders whose text nobody has checked. */
export const Sealed = { flags, settings, toolOf };

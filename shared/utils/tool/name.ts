export const ToolName = [
  "task",
  "relay",
  "search",
  "wait",
  "routine",
  "project",
  "helper",
  "remember",
  "forget",
  "personality",
  "comments",
] as const;
export type ToolName = (typeof ToolName)[number];

type ToolId = `mcp__sidecar__${ToolName}`;

const idOf = (name: ToolName): ToolId => `mcp__sidecar__${name}`;

const IDS = ToolName.map(idOf);

const nameOf = (id: string): ToolName | undefined => ToolName.find((name) => idOf(name) === id);

export const SidecarTool = { IDS, idOf, nameOf };

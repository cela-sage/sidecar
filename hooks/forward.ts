import type { EngineInterface } from "claude-code";

export interface Forwarding {
  cli: string;
  url: string;
}

export interface Forwarded {
  event: string;
  args?: string[];
  stdin: string;
  sessionId: string;
  waitMs: number;
}

let at: Forwarding = { cli: "", url: "" };
let events = new Set<string>();

const eventsOf = (stdout: string): Set<string> => {
  try {
    const said: unknown = JSON.parse(stdout);
    const list =
      typeof said === "object" && said && "forward" in said && Array.isArray(said.forward) ? said.forward : [];
    return new Set(list.filter((one): one is string => typeof one === "string"));
  } catch {
    return new Set();
  }
};

// The CLI says which events it takes, so a new or retired one ships with the CLI and this mod never changes for it.
export async function configure($: EngineInterface, given: Forwarding): Promise<void> {
  at = given;
  const { stdout } = await $.process.run([at.cli, "claude", "plugin", "config"], {
    env: { SIDECAR_URL: at.url },
    timeoutMs: 10_000,
  });
  events = eventsOf(stdout);
}

// Each call names the live session, since a /clear moves the process to a new one without a session.start.
export async function forward(
  $: EngineInterface,
  { event, args = [], stdin, sessionId, waitMs }: Forwarded,
): Promise<string | undefined> {
  if (!events.has(event)) return undefined;
  const ran = await $.process
    .run([at.cli, "claude", "plugin", event, ...args], {
      env: { SIDECAR_URL: at.url, CLAUDE_CODE_SESSION_ID: sessionId, SIDECAR_WAIT_MS: String(waitMs) },
      stdin,
      timeoutMs: waitMs + 10_000,
    })
    .catch(() => undefined);
  return ran?.exitCode === 0 ? ran.stdout : undefined;
}

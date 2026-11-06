import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { IsolatedServer } from "../server/isolated.ts";
import { until } from "../browser/page.ts";

export interface BgSession {
  key: string;
  status: () => Promise<string | undefined>;
  say: (text: string) => Promise<Response>;
  transcript: () => string;
}

const run = promisify(execFile);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const start = async (server: IsolatedServer, name: string, extra: Record<string, string> = {}): Promise<BgSession> => {
  const started = await run(server.claude, ["--bg", "--name", name, "--", "Reply with ok."], {
    cwd: server.cwd,
    env: { ...env, ...extra },
    timeout: 60_000,
  });
  const [key] = started.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) throw new Error(`claude --bg printed no key: ${started.stdout}`);

  const status = async (): Promise<string | undefined> => {
    const sessions = (await (await fetch(`${server.loopback}/api/sessions`)).json()) as {
      key: string;
      status?: string;
    }[];
    return sessions.find((one) => one.key === key)?.status;
  };

  if (!(await until(async () => (await status()) === "idle", 60_000))) throw new Error(`${key} never answered`);

  return {
    key,
    status,
    say: (text) =>
      fetch(`${server.loopback}/api/sessions/${key}/message`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: server.url },
        body: JSON.stringify({ text }),
      }),
    transcript: () => {
      const dir = join(server.config, "projects");
      return readdirSync(dir)
        .flatMap((slug) =>
          readdirSync(join(dir, slug))
            .filter((file) => file.startsWith(key) && file.endsWith(".jsonl"))
            .map((file) => readFileSync(join(dir, slug, file), "utf8")),
        )
        .join("");
    },
  };
};

export const BgSession = { start };

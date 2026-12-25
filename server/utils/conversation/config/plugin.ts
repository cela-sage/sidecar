import { homedir } from "node:os";
import { createError } from "h3";
import z from "zod";
import {
  PLUGIN_SCOPES,
  type InstalledPlugin,
  type PluginAct,
  type PluginAdds,
  type PluginDone,
  type PluginList,
  type PluginOffer,
  type PluginScope,
} from "../../../../shared/types/conversation/plugin.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { cwdOf } from "../../file/tree.ts";
import { GlobalConfig } from "../../claude/global-config.ts";
import { Host } from "../../../../lib/claude.ts";

export interface PluginChange {
  key: string;
  act: PluginAct;
  id: string;
  scope?: PluginScope;
}

const FOLDERS = ["skills-dir", "inline"];
const LOCKED = "sidecar";
const READS_MS = 30_000;
const ACTS_MS = 180_000;
const DESCRIPTION_CHARS = 300;

// A plugin loaded for a single session has a scope of its own, which no install takes.
const Listed = z.object({
  installed: z.array(
    z.object({
      id: z.string(),
      version: z.string().optional(),
      scope: z.enum(PLUGIN_SCOPES).optional().catch(undefined),
      enabled: z.boolean().optional(),
      installPath: z.string().optional(),
    }),
  ),
  available: z.array(
    z.object({
      pluginId: z.string(),
      name: z.string(),
      description: z.string().optional(),
      installCount: z.number().optional(),
    }),
  ),
});

const Said = z.object({
  outcome: z.string(),
  message: z.string().optional(),
  oldVersion: z.string().optional(),
  newVersion: z.string().optional(),
});

export interface PluginCliOptions {
  key: string;
  args: string[];
  timeoutMs: number;
}

const cli = async ({ key, args, timeoutMs }: PluginCliOptions): Promise<string> => {
  const ran = [...GlobalConfig.flagsOf(key), "plugin", ...args];
  return (await Host.run(ran, { cwd: cwdOf(key) ?? homedir(), timeoutMs })).stdout;
};

const installedOf = ({
  id,
  version,
  scope,
  enabled,
  installPath,
}: z.infer<typeof Listed>["installed"][number]): InstalledPlugin => {
  const [name = id, from = ""] = id.split("@");
  return {
    id,
    name,
    from,
    isEnabled: !!enabled,
    isLocked: name === LOCKED && FOLDERS.includes(from),
    ...filled({ version, scope }),
    ...(FOLDERS.includes(from) && installPath ? { folder: installPath } : {}),
  };
};

const offerOf = ({
  pluginId,
  name,
  description,
  installCount,
}: z.infer<typeof Listed>["available"][number]): PluginOffer => ({
  id: pluginId,
  name,
  description: (description ?? "").slice(0, DESCRIPTION_CHARS),
  ...filled({ installs: installCount }),
});

const rank = ({ isLocked, folder }: InstalledPlugin): number => {
  if (isLocked) return 0;
  return folder ? 1 : 2;
};

const list = async (key: string): Promise<PluginList> => {
  const { installed, available } = Listed.parse(
    JSON.parse(await cli({ key, args: ["list", "--json", "--available"], timeoutMs: READS_MS })),
  );
  const held = new Set(installed.map(({ id }) => id));
  return {
    installed: installed.map(installedOf).toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)),
    available: available
      .filter(({ pluginId }) => !held.has(pluginId))
      .map(offerOf)
      .toSorted((a, b) => (b.installs ?? 0) - (a.installs ?? 0)),
    scopes: PLUGIN_SCOPES.filter((scope) => scope !== "user" || !GlobalConfig.isWithout(key)),
  };
};

const SECTION = /^\s*(Skills|Agents|Hooks|MCP servers|LSP servers) \((\d+)\)\s*(.*)$/;
const ALWAYS_ON = /^\s*Always-on:\s*(\S+) tok/;
const HOOKS_NOTE = /\s*\(harness-only[^)]*\)\s*$/;

const addsOf = (text: string): PluginAdds[] => {
  const adds: PluginAdds[] = [];
  for (const line of text.split("\n")) {
    const [, kind, count, items = ""] = SECTION.exec(line) ?? [];
    if (kind && Number(count)) adds.push({ kind, items: items.replace(HOOKS_NOTE, "") });
    const [, tokens] = ALWAYS_ON.exec(line) ?? [];
    if (tokens) adds.push({ kind: "Always on", items: `${tokens} tokens in every session` });
  }
  return adds;
};

const details = async (key: string, id: string): Promise<PluginAdds[]> =>
  addsOf(await cli({ key, args: ["details", id], timeoutMs: READS_MS }));

const saidOf = (raw: string): z.infer<typeof Said> | undefined => {
  const [line] = raw.split("\n").filter((one) => one.startsWith("{"));
  return line ? Said.safeParse(JSON.parse(line)).data : undefined;
};

const stdoutOf = (error: unknown): string => {
  const parsed = z.object({ stdout: z.string() }).safeParse(error);
  return parsed.success ? parsed.data.stdout : "";
};

// Without -y the CLI refuses a marketplace's changed install command rather than accepting it unseen.
const change = async ({ key, act, id, scope }: PluginChange): Promise<PluginDone> => {
  const args = [act, id, "--json", ...(scope ? ["--scope", scope] : [])];
  const raw = await cli({ key, args, timeoutMs: ACTS_MS }).catch((error: unknown) => {
    const message = saidOf(stdoutOf(error))?.message ?? `The plugin did not ${act}`;
    throw createError({ data: { message }, statusCode: 409, statusMessage: "The plugin did not change" });
  });
  const said = saidOf(raw);
  return filled({ version: said?.newVersion, oldVersion: said?.oldVersion });
};

export const Plugins = { change, details, list };

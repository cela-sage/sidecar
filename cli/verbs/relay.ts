import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { sendToInbox, type SendResult } from "../../server/utils/sessions/inbox.ts";
import { claudeBinary } from "../../server/utils/sessions/jobs.ts";
import { isKey, keyOf, registryHome } from "../../server/utils/sessions/paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "../../server/utils/sessions/registry.ts";
import { signed } from "../../server/utils/sessions/relay.ts";
import { Spawns } from "../../server/utils/sessions/spawns.ts";
import { wake } from "../../server/utils/sessions/wake.ts";

const USAGE = 'sidecar relay lists conversations, sidecar relay <key|name> "<text>" [--slug s] sends, sidecar relay --self "<text>" sends to this conversation, and sidecar relay --new "<text>" [--name t] [--cwd d] [--model m] [--effort e] [--agent a] starts one';
const REFUSED: SendResult = { ok: false, reason: "refused-by-inbox" };

const me = (): string => keyOf(process.env.CLAUDE_CODE_SESSION_ID || "");

// The parser drops waiting, the one status that changes how a message should read, so it comes from the file.
const statusOf = (entry: RegistryEntry): string => {
  try {
    const raw = JSON.parse(readFileSync(join(registryHome(), `${entry.pid}.json`), "utf8")) as { waitingFor?: string; status?: string };
    return raw.waitingFor ? `waiting (${raw.waitingFor})` : raw.status || "?";
  } catch {
    return entry.status || "?";
  }
};

const row = (entry: RegistryEntry): string =>
  `${keyOf(entry.id)}  ${statusOf(entry)}  ${entry.name || "(unnamed)"}  ${entry.cwd || ""}${keyOf(entry.id) === me() ? "  (this session)" : ""}`;

const list = (rows: RegistryEntry[]): void => console.log(rows.map(row).join("\n") || "no live session");

interface NewOptions {
  text: string;
  name?: string;
  cwd?: string;
  model?: string;
  effort?: string;
  agent?: string;
}

// Inherited CLAUDE* variables would make the new session a child of this one, on this one's socket.
const start = ({ text, name = "(unnamed)", cwd = process.cwd(), model, effort, agent }: NewOptions): number => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));
  const args = [
    "--bg",
    ...(name === "(unnamed)" ? [] : ["-n", name]),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    ...(agent ? ["--agent", agent] : []),
    signed({ text, from: me() }),
  ];
  try {
    const plain = execFileSync(claudeBinary(), args, { cwd, env, encoding: "utf8" }).replace(/\x1b\[[0-9;]*m/g, "");
    const [id = plain.trim()] = plain.match(/\b[0-9a-f]{8}\b/) ?? [];
    if (me() && isKey(id)) Spawns.record({ key: id, by: me() });
    console.log(`started  ${id}  ${name}  ${cwd}`);
    return 0;
  } catch (error) {
    const { stderr, message } = error as Error & { stderr?: string };
    console.error(String(stderr || message).trim());
    console.log(`refused  ${name}  ${cwd}`);
    return 2;
  }
};

const woken = async (key: string): Promise<RegistryEntry[]> => {
  const isUp = await wake(key).catch((error: Error & { stderr?: string }) => {
    console.error(String(error.stderr || error.message).trim());
    return false;
  });
  const entry = isUp ? entryOf(key) : undefined;
  if (entry) console.log(`woke  ${key}`);
  return entry ? [entry] : [];
};

const send = async (target: RegistryEntry, text: string, slug?: string): Promise<number> => {
  const keyFile = keyFileOf(target.pid);
  const token = keyFile ? readFileSync(keyFile, "utf8").trim() : "";
  const result =
    token && target.messagingSocketPath
      ? await sendToInbox({
          socketPath: target.messagingSocketPath,
          token,
          text,
          ...(slug ? { slug } : {}),
          ...(me() ? { from: me() } : {}),
        })
      : REFUSED;
  const said = result.ok ? "delivered" : result.reason === "dropped-as-repeat" ? "dropped" : "refused";
  if (said === "dropped") console.error("Claude Code dropped it as a repeat of your last message there, so change the words and send it again");
  console.log(`${said}  ${row(target)}`);
  return result.ok ? 0 : 2;
};

const run = async (argv: string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      slug: { type: "string" },
      new: { type: "boolean" },
      self: { type: "boolean" },
      name: { type: "string" },
      cwd: { type: "string" },
      model: { type: "string" },
      effort: { type: "string" },
      agent: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (values.new) {
    const [text] = positionals;
    if (!text) {
      console.error(`nothing to start. ${USAGE}`);
      return 1;
    }
    return start({ ...values, text });
  }
  if (values.self && !me()) {
    console.error("--self needs CLAUDE_CODE_SESSION_ID");
    return 1;
  }
  const [who = "", text = ""] = values.self ? [me(), ...positionals] : positionals;
  const sessions = liveEntries().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!who) {
    list(sessions);
    return 0;
  }
  const needle = who.toLowerCase();
  const live = sessions.filter((one) =>
    values.self
      ? keyOf(one.id) === me()
      : keyOf(one.id) !== me() && (keyOf(one.id) === needle || (one.name || "").toLowerCase().includes(needle)),
  );
  const hits = live.length || !text || values.self || !isKey(needle) || needle === me() ? live : await woken(needle);
  const [target] = hits;
  if (hits.length !== 1 || !text || !target) {
    const why = hits.length === 1 ? "nothing to send: pass the text after the session" : hits.length ? "ambiguous, pick a key:" : `no live session matches ${JSON.stringify(who)}:`;
    console.error(why);
    list(hits.length ? hits : sessions);
    return 1;
  }
  return send(target, text, values.slug);
};

export const RelayCommand = { run };

import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import z from "zod";
import { readTextSafe } from "../../lib/file.ts";
import { Json } from "../../lib/json.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { CliSecret } from "../../lib/sidecar/secret.ts";
import { errorText } from "../../lib/text.ts";
import { plain } from "../../server/utils/conversation/reach/marker.ts";
import { Agent } from "../../server/utils/model/agent.ts";
import type { TestSession } from "./session.ts";
import { Env } from "../../lib/env.ts";
import { Command } from "../../lib/command.ts";

export interface LeadStart {
  code: string;
  config: string;
  effort?: string;
  prompt: string;
  role: string;
  session: TestSession;
}

interface Said {
  isMine: boolean;
  text: string;
}

/** Who answers in a test copy: a Project Lead, and Chief of Staff while there is no project. */
const ROLES = ["project-lead", "executive-assistant"];
const READ_ONLY = ["Read", "Glob", "Grep"];
const ANSWER_MS = 300_000;
const INTERRUPTED = "[Request interrupted by user]";
const TEST_COPY = `You are in a test copy of Sidecar that the user opened to try it out. You read the project's folders and answer the user, and nothing else runs in it: no command, no change to a file, the board or the project. The leads and agents here are stand-ins that never answer. Asked for any of that, say in a few words that the test copy only talks, and what you would do in their real Sidecar. Say only what you did as done, put no card in your answer, and take the brief below for the one \`sidecar brief\` prints.`;

const Frame = z.discriminatedUnion("type", [
  z.object({ token: z.string(), type: z.literal("auth") }),
  z.object({ message: z.object({ content: z.string() }), type: z.literal("user") }),
]);
const Control = z.object({ do: z.string() });
const Settings = z.object({ projects: z.array(z.object({ folders: z.array(z.string()) })) });
const Rules = z.object({ output: z.string().default("") });

const foldersIn = (config: string): string[] =>
  Json.parse(Settings, readTextSafe(join(config, "sidecar", "config.json")))?.projects.flatMap(
    ({ folders }) => folders,
  ) ?? [];

const promptOf = (said: Said[]): string => {
  const talk = said.map(({ isMine, text }) => `${isMine ? "You" : "The user"}: ${text}`);
  return ["Your talk with the user so far:", ...talk, "Answer what they said last."].join("\n\n");
};

/** Lets the Project Lead of a test copy answer for real, on the login of whoever runs it, with the session's own files as its voice. */
const open = ({ code, config, effort, prompt, role, session }: LeadStart): (() => void) => {
  const said: Said[] = [];
  const queue: string[] = [];
  let answering: AbortController | undefined;

  const brief = async (): Promise<string> => {
    const env = Env.inherit({ CLAUDE_CODE_SESSION_ID: session.id, CLAUDE_CONFIG_DIR: config });
    const { stdout } = await Command.run([process.execPath, join(code, "cli", "main.ts"), "brief"], { env });
    return stdout.trim();
  };
  const rules = async (): Promise<string> => {
    const { cwd, id } = session;
    const reply = await fetch(`${SidecarServer.loopback}/api/cli/hook/start`, {
      body: JSON.stringify({ input: { cwd, session_id: id, source: "startup" }, page: 1, pages: 1 }),
      headers: { "content-type": "application/json", [CliSecret.HEADER]: CliSecret.read(join(config, "sidecar")) },
      method: "POST",
    });
    return Rules.parse(await reply.json()).output;
  };
  const told = rules();
  const system = async (): Promise<string> => {
    const file = readFileSync(join(code, "agents", `${role}.md`), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
    return [file, await told, TEST_COPY, await brief()].filter(Boolean).join("\n\n");
  };

  const answer = async (signal: AbortSignal): Promise<void> => {
    const text = await Agent.opus({
      addDirs: foldersIn(config),
      cwd: session.cwd,
      ...(effort ? { effort } : {}),
      prompt: promptOf(said),
      signal,
      system: await system(),
      timeoutMs: ANSWER_MS,
      tools: READ_ONLY,
    });
    said.push({ isMine: true, text });
    await session.say({ text, type: "assistant" });
  };
  const work = async (): Promise<void> => {
    if (answering) return;
    session.be("busy");
    for (let text = queue.shift(); text; text = queue.shift()) {
      const { signal } = (answering = new AbortController());
      said.push({ isMine: false, text });
      await session.say({ text, type: "user" });
      await answer(signal).catch((error: unknown) =>
        session.say(
          signal.aborted
            ? { text: INTERRUPTED, type: "user" }
            : { isFault: true, text: errorText(error), type: "assistant" },
        ),
      );
    }
    answering = undefined;
    session.be("idle");
  };
  const hear = (text: string): void => {
    const control = Json.parse(Control, text);
    if (control?.do === "stop") answering?.abort();
    if (control) return;
    void session.tell("landed", { text });
    queue.push(text);
    void work();
  };

  const token = randomBytes(16).toString("hex");
  const read = (socket: Socket): void => {
    let isKnown = false;
    createInterface({ input: socket }).on("line", (line) => {
      const frame = Json.parse(Frame, line);
      if (frame?.type === "auth") isKnown = frame.token === token;
      if (frame?.type === "user" && isKnown) hear(plain(frame.message.content));
    });
  };
  const socket = join(dirname(config), `${session.key}.sock`);
  const inbox = createServer(read).listen(socket, () => {
    session.listen({ socket, token });
    void session.tell("commands", []);
  });
  queue.push(prompt);
  void work();
  return () => {
    answering?.abort();
    inbox.close();
  };
};

export const Lead = { ROLES, open };

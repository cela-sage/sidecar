import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, openSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { isAbsolute, join, relative, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import z from "zod";
import { ACTS, PICTURE, WRITES, type Act } from "./acts.ts";
import { launchShooter, type Shooter } from "./page.ts";
import { describeStep } from "./step.ts";

const USAGE =
  "usage: node tools/shoot/writes.ts --sweep <folder with serve.sh and seed-write.sh> --out <folder outside the checkout> [--only <id>,...] [--width 1512] [--theme dark]";
const CHECKOUT = resolve(import.meta.dirname, "../..");
const READY_MS = 60_000;
const SERVER_NAME = "writes";
// Folders no hand server stands on, so each run's rebuild moves nothing under another server.
const SEED = "write-run/seed";
const REPO = "write-run/repo";

const list = <T extends z.ZodType>(item: T) =>
  z.preprocess((text) => (typeof text === "string" ? text.split(",").filter(Boolean) : text), z.array(item).min(1));

const outside = (folder: string): boolean => relative(CHECKOUT, folder).startsWith("..");

const Args = z.object({
  sweep: z
    .string()
    .refine(isAbsolute, "an absolute folder")
    .refine((folder) => ["serve.sh", "seed-write.sh", "servers.sh"].every((one) => existsSync(join(folder, one))), {
      message: "a folder that holds serve.sh, seed-write.sh and servers.sh",
    }),
  out: z.string().refine(isAbsolute, "an absolute folder").refine(outside, "a folder outside the checkout"),
  only: list(z.string()).optional(),
  width: list(z.coerce.number().int().positive()).default([1512]),
  height: z.coerce.number().int().positive().default(949),
  theme: list(z.enum(["light", "dark"])).default(["dark"]),
});

const { values } = parseArgs({
  options: {
    sweep: { type: "string" },
    out: { type: "string" },
    only: { type: "string" },
    width: { type: "string" },
    height: { type: "string" },
    theme: { type: "string" },
  },
});
const args = Args.safeParse(values);
if (!args.success) {
  console.error(`${z.prettifyError(args.error)}\n${USAGE}`);
  process.exit(2);
}
const { sweep, out, only, width: widths, height, theme: themes } = args.data;
if (!existsSync(join(CHECKOUT, ".output-check/server/index.mjs"))) {
  console.error("no build in .output-check, so run pnpm build first");
  process.exit(2);
}
const picked = ACTS.filter((one) => !only || only.includes(one.id));
if (!picked.length) {
  console.error(`no act is named ${only?.join(", ")}`);
  process.exit(2);
}

interface Pressed {
  id: string;
  act: string;
  screen: string;
  state: string;
  steps: string[];
  width: number;
  theme: "light" | "dark";
  file: string;
  wrote: string[];
  refused: string[];
  hit: boolean;
  missed?: string;
}

const freePort = (): Promise<number> =>
  new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => (port ? done(port) : fail(new Error("no free port on 127.0.0.1"))));
    });
  });

const seed = (port: number): void => {
  const built = spawnSync(
    "sh",
    [join(sweep, "seed-write.sh"), CHECKOUT, String(port), join(sweep, SEED), join(sweep, REPO)],
    { encoding: "utf8" },
  );
  if (built.status) throw new Error(`seed-write.sh failed: ${built.stderr.trim() || built.stdout.trim()}`);
};

// A server open to the network would hand the seed to other devices, so the run trusts only its own loopback line.
const isOwnLoopback = (port: number): boolean => {
  const listed = spawnSync(join(sweep, "servers.sh"), { encoding: "utf8" }).stdout;
  const line = listed.split("\n").find((one) => one.includes(`:${port} `));
  return (
    !!line?.startsWith(`127.0.0.1:${port} `) && line.includes("shell-bin") && line.includes(`/${SERVER_NAME}/claude`)
  );
};

const ended = new WeakSet<ChildProcess>();

const serve = async (port: number, log: number): Promise<ChildProcess> => {
  rmSync(join(sweep, SERVER_NAME), { recursive: true, force: true });
  const server = spawn("sh", [join(sweep, "serve.sh"), SERVER_NAME, String(port), CHECKOUT, SEED], {
    stdio: ["ignore", log, log],
  });
  server.once("exit", () => ended.add(server));
  const until = Date.now() + READY_MS;
  while (Date.now() < until && !ended.has(server)) {
    const answered = await fetch(`http://localhost:${port}/api/sessions`).catch(() => undefined);
    if (answered?.ok) {
      if (isOwnLoopback(port)) return server;
      server.kill("SIGTERM");
      throw new Error(`the server on ${port} is not this run's loopback server, so it was stopped`);
    }
    await sleep(500);
  }
  server.kill("SIGTERM");
  throw new Error(`the server on ${port} did not answer within ${READY_MS / 1000} s`);
};

const stop = async (server: ChildProcess): Promise<void> => {
  if (ended.has(server)) return;
  const exited = new Promise((done) => server.once("exit", done));
  server.kill("SIGTERM");
  await Promise.race([exited, sleep(5_000)]);
};

// Each press runs on a fresh seed and a fresh server, since a press changes the seed and its repository for the next.
interface PressOptions {
  shooter: Shooter;
  one: Act;
  size: { width: number; theme: "light" | "dark" };
}

const press = async ({ shooter, one, size }: PressOptions): Promise<Pressed> => {
  const file = `acts/${one.id}--${size.width}-${size.theme}.png`;
  const wants = WRITES.filter((write) => write.act === one.act);
  const entry = {
    id: one.id,
    act: one.act,
    screen: one.screen,
    state: one.state,
    steps: (one.steps ?? []).map(describeStep),
    ...size,
    file,
  };
  seed(await freePort());
  const port = await freePort();
  const server = await serve(port, openSync(join(out, "server.log"), "a"));
  try {
    const taken = await shooter.shoot({
      url: `http://localhost:${port}${one.path}`,
      height,
      ...size,
      steps: (one.steps ?? []).map((step) =>
        step.do === "choose" || step.do === "paste"
          ? { ...step, files: step.files.map((file) => join(out, file)) }
          : step,
      ),
      storage: one.storage,
      lets: WRITES,
      picks: [join(sweep, REPO)],
    });
    writeFileSync(join(out, file), taken.png);
    const hit = taken.wrote.some((line) => wants.some((write) => write.path.test(line.split(" ")[1] ?? "")));
    return { ...entry, wrote: taken.wrote, refused: taken.refused, hit };
  } catch (error) {
    return {
      ...entry,
      wrote: [],
      refused: [],
      hit: false,
      missed: error instanceof Error ? error.message : String(error),
    };
  } finally {
    await stop(server);
  }
};

const verdictOf = (one: Pressed): string => {
  if (one.missed) return `missed: ${one.missed}`;
  return one.hit ? "sent" : "not sent";
};

const indexOf = (pressed: Pressed[]): string =>
  [
    "# Write set",
    "",
    "Each act is pressed on a fresh copy of the write seed, on its own server at 127.0.0.1 with the stand-in engine and shell, which the run starts and stops. It lets through only the writes in tools/shoot/acts.ts and refuses and names every other.",
    "",
    "| Act | State | Size | Its write | Wrote | Refused | Shot |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...pressed.map((one) =>
      [
        "",
        one.act,
        `${one.state} \`${one.id}\``,
        `${one.width} ${one.theme}`,
        verdictOf(one).replaceAll("|", "\\|"),
        one.wrote.join(", ") || "nothing",
        one.refused.join(", ") || "nothing",
        one.missed ? "" : `[shot](${one.file})`,
        "",
      ]
        .join(" | ")
        .trim(),
    ),
    "",
  ].join("\n");

const ONE_PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

mkdirSync(join(out, "acts"), { recursive: true });
writeFileSync(join(out, PICTURE), Buffer.from(ONE_PIXEL, "base64"));
const shooter = await launchShooter({ width: Math.max(...widths), height });
const pressed: Pressed[] = [];
try {
  for (const one of picked) {
    for (const theme of themes) {
      for (const width of widths) {
        const done = await press({ shooter, one, size: { width, theme } });
        pressed.push(done);
        console.log(`${done.file} ${verdictOf(done)}, wrote ${done.wrote.length}, refused ${done.refused.length}`);
        writeFileSync(join(out, "index.json"), `${JSON.stringify(pressed, undefined, 2)}\n`);
        writeFileSync(join(out, "index.md"), indexOf(pressed));
      }
    }
  }
} finally {
  shooter.stop();
}
const sent = pressed.filter((one) => one.hit).length;
console.log(`${sent} of ${pressed.length} presses sent their write, listed in ${join(out, "index.md")}`);

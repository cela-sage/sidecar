import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { Names } from "../names.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { InstallStage, type InstallStage as Stage } from "./install-stage.ts";
import { Leftovers } from "./leftovers.ts";
import { Report, until } from "./live-page.ts";
import { RenderQueue } from "./queue.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;
const { root: ROOT } = InstallStage;
const ROLES = ["domain-lead", "solution-lead", "individual-contributor", "executive-assistant"];
const FIRST = "first-project";
const MAX_TARBALL_BYTES = 100 * 1024 * 1024;

const rolesAreGeneric = (): void => {
  for (const role of ROLES) {
    const file = join(ROOT, "agents", `${role}.md`);
    const text = existsSync(file) ? readFileSync(file, "utf8") : "";
    check(`the plugin carries the ${role} role`, !!text);
    const personal = [...Names.in(text), ...(text.match(/\/Users\/|~\/Notes|on-demand\//g) ?? [])];
    check(`the ${role} role names no person, employer or personal path`, !personal.length, personal.join(", "));
  }
};

const packaged = (): string | undefined => {
  const built = spawnSync(process.execPath, [join(ROOT, "tools", "package.ts")], { cwd: ROOT, encoding: "utf8" });
  const tarball = built.stdout.trim().split("\n").at(-1) ?? "";
  const isBuilt = built.status === 0 && existsSync(tarball);
  check("the package builds", isBuilt, isBuilt ? tarball : `${built.stdout}${built.stderr}`.slice(0, 300));
  return isBuilt ? tarball : undefined;
};

const walk = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.isFile() ? [path] : [];
  });

// Node's own binary holds its authors' names and paths, and it is the one file this package did not write.
const scanned = (root: string): { names: string[]; paths: string[] } => {
  const files = walk(root).filter((file) => file !== join(root, "node"));
  const names = Names.scan(root, files.map((file) => file.slice(root.length + 1)));
  const paths = files.flatMap((file) => {
    const body = readFileSync(file);
    return !body.includes(0) && body.toString("utf8").includes("/Users/") ? [file.slice(root.length + 1)] : [];
  });
  return { names: names.map(({ file, line, word }) => `${file}:${line} ${word}`), paths };
};

const packageHolds = (tarball: string): void => {
  check("the package stays small enough to download on a call", statSync(tarball).size < MAX_TARBALL_BYTES, `${Math.round(statSync(tarball).size / 1024 / 1024)} MB`);
  const unpacked = mkdtempSync(join(tmpdir(), "sidecar-package-"));
  execFileSync("tar", ["-xzf", tarball, "-C", unpacked]);
  const root = join(unpacked, "sidecar");
  for (const part of ["LICENSE", "node", "bin/sidecar", "agents/domain-lead.md", "rules/sidecar.md", "hooks/register.tsx", ".output/server/index.mjs"])
    check(`the package holds ${part}`, existsSync(join(root, part)));
  const license = existsSync(join(root, "LICENSE")) ? readFileSync(join(root, "LICENSE"), "utf8") : "";
  check("its LICENSE reserves every right", /all rights reserved/i.test(license));
  check("it ships no source maps", !walk(root).some((file) => file.endsWith(".map")));
  check("it ships no desktop app", !existsSync(join(root, "desktop")));
  const { names, paths } = scanned(root);
  check("it names nobody outside LICENSE and plugin.json", !names.length, names.slice(0, 8).join("; "));
  check("it holds no path under /Users", !paths.length, paths.slice(0, 8).join("; "));
  rmSync(unpacked, { recursive: true, force: true });
};

const installCommand = (): string => join(ROOT, "tools", "install.sh");

const installs = async (stage: Stage): Promise<void> => {
  check("the stage has no Node on PATH", (await stage.sh("command -v node")).code !== 0);
  const { code, out } = await stage.run("/bin/zsh", ["-c", readFileSync(installCommand(), "utf8")]);
  check("the install command works from nothing", code === 0, code === 0 ? "" : out.slice(-600));
  check("it says what it installs", [".sidecar/app", ".claude/skills/sidecar", "LaunchAgent", "sidecar uninstall"].every((part) => out.includes(part)), out.slice(0, 400));
  check("it tells them to run claude in their folder once", out.includes(stage.project) && /run `?claude`?/i.test(out));
  check("it logged in to gh itself, so it logged out again", !stage.gh.isLoggedIn() && stage.gh.calls().includes("auth logout"), stage.gh.calls());
  check("that login left nothing in their gh settings", !existsSync(join(stage.home, ".config", "gh")));
  const link = join(stage.config, "skills", "sidecar");
  check("the plugin is linked to the app", existsSync(link) && lstatSync(link).isSymbolicLink() && readlinkSync(link) === stage.app);
  const plugins = await stage.run(join(stage.home, ".local", "bin", "claude"), ["plugin", "list", "--json"]);
  check("Claude Code lists the plugin", plugins.out.includes("sidecar@skills-dir"), plugins.out.slice(0, 200));
  const status = await stage.run(stage.sidecar, ["status"]);
  check("the server came up through launchd, with no Node on PATH", status.code === 0, status.out.slice(0, 300));
  if (status.code !== 0) Report.finish();
};

const api = async <T>(stage: Stage, path: string, init?: RequestInit): Promise<T> => {
  const reply = await fetch(`${stage.loopback}${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: stage.loopback },
  });
  return (await reply.json()) as T;
};

const firstProject = async (stage: Stage): Promise<void> => {
  const projects = await api<{ key: string; folder: string }[]>(stage, "/api/projects");
  check("the only project is the folder the install ran in", projects.length === 1 && projects[0]?.folder === stage.project, JSON.stringify(projects).slice(0, 200));
  const config = join(stage.config, "sidecar", "config.json");
  const kept = readFileSync(config, "utf8");
  writeFileSync(config, "{ not json");
  const status = await stage.run(stage.sidecar, ["status"]);
  check("a broken config says so in sidecar status", status.out.includes(config), status.out.slice(0, 300));
  writeFileSync(config, kept);
};

interface Entry {
  kind: string;
  text?: string;
  who?: string;
  verdict?: string;
}

const historyOf = (stage: Stage, slug: string): Entry[] => {
  const file = join(stage.config, "sidecar", "history", `${slug}.jsonl`);
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as Entry);
};

const put = (stage: Stage, slug: string, project: string): Promise<{ starts?: boolean }> =>
  api(stage, `/api/tasks/${slug}`, { method: "PATCH", body: JSON.stringify({ project }) });

const LEAD = "You are the Domain Lead";
const IC = "You are the Individual Contributor";
const TAIL_ROWS = 6;

const whatHappened = (stage: Stage): string => {
  const transcripts = walk(join(stage.config, "projects")).filter((file) => file.endsWith(".jsonl"));
  const rows = transcripts.flatMap((file) => [`\n--- ${file.split("/").slice(-1)[0]}`, ...readFileSync(file, "utf8").trim().split("\n").slice(-TAIL_ROWS).map((row) => row.slice(0, 500))]);
  const log = join(stage.config, "sidecar", "server.log");
  const server = existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-TAIL_ROWS).join("\n") : "";
  return `${rows.join("\n")}\n--- server.log\n${server}`;
};

const leadSettles = async (stage: Stage, model: StubModel): Promise<void> => {
  const started = Date.now();
  const created = await stage.run(stage.sidecar, ["task", "new", "First question"]);
  const slug = created.out.trim().split("\n").at(-1)?.trim() ?? "";
  check("a stranger can open a workstream", created.code === 0 && !!slug, created.out.slice(0, 200));

  const projects = await api<{ key: string }[]>(stage, "/api/projects");
  const key = projects[0]?.key ?? "";
  await put(stage, slug, key);
  const refused = await until(async () => JSON.stringify(historyOf(stage, slug)).includes("trust"), 40_000);
  check("a lead refused for an untrusted folder says so in the workstream's history", refused, JSON.stringify(historyOf(stage, slug)).slice(-300));

  stage.trust(stage.project);
  const icTitle = `[${key}] IC ${slug} first`;
  model.callNext({
    name: "Bash",
    when: (asked) => asked.includes(LEAD),
    input: { command: "command -v sidecar", description: "where the bare sidecar comes from" },
  });
  model.callNext({
    name: "Bash",
    when: (asked) => asked.includes(LEAD),
    input: {
      command: `sidecar relay --new --agent individual-contributor --cwd "${stage.project}" --name "${icTitle}" "Pick the first icon for ${slug}."`,
      description: "start the Individual Contributor",
    },
  });
  model.callNext({
    name: "Bash",
    when: (asked) => asked.includes(IC),
    input: {
      command: `sidecar task ${slug} escalate "Which icon?" --options "Round" --options "Square"`,
      description: "ask the lead",
    },
  });
  await put(stage, slug, key);
  const asked = await until(async () => historyOf(stage, slug).some((one) => one.kind === "escalation" || one.kind === "ask"), 90_000);
  check("the lead started an Individual Contributor, who escalated", asked, asked ? "" : whatHappened(stage));

  const requests = model.requests();
  const leads = requests.filter((one) => one.includes(LEAD));
  check("the lead runs on the plugin's role file", leads.length > 0);
  check("the lead read the sidecar's rule", leads.some((one) => one.includes("The sidecar is installed")));
  const resolved = leads.some((one) => one.includes(join(stage.config, "skills", "sidecar", "bin", "sidecar")));
  check("the bare sidecar resolves to the plugin inside a --bg --agent session", resolved);

  model.callNext({
    name: "Bash",
    when: (one) => one.includes(LEAD),
    input: { command: `sidecar task ${slug} judge "Square reads better" --pick 2 --settle`, description: "settle it" },
  });
  await stage.run(stage.sidecar, ["relay", `[${key}] DL`, `Your Individual Contributor asked about ${slug}.`]);
  const settled = await until(async () => historyOf(stage, slug).some((one) => one.kind === "judge" || one.kind === "decide"), 90_000);
  check("the lead settled the first question", settled, JSON.stringify(historyOf(stage, slug)).slice(-300));
  console.log(`      from a workstream to a settled question in ${Math.round((Date.now() - started) / 1000)} s`);
};

const OWN_ROLE = "You are the role file this user wrote themselves";
const PLUGIN_ROLE = "You are the Solution Lead";

const ownRoleWins = async (stage: Stage, model: StubModel): Promise<void> => {
  const agents = join(stage.config, "agents");
  mkdirSync(agents, { recursive: true });
  writeFileSync(join(agents, "solution-lead.md"), `---\nname: solution-lead\ndescription: A role of the user's own\n---\n\n${OWN_ROLE}.\n`);
  const renamed = "renamed from inside";
  model.callNext({
    name: "Bash",
    when: (asked) => asked.includes(OWN_ROLE),
    input: { command: `sidecar title --project ${FIRST} --role SL --task own-role "${renamed}"`, description: "name this conversation" },
  });
  const started = await stage.run(stage.sidecar, ["relay", "--new", "--agent", "solution-lead", "--name", `[${FIRST}] SL own-role first`, "Say hello."]);
  check("sidecar relay --new starts a conversation in its own folder", started.out.startsWith("started") && started.out.includes(stage.project), started.out.slice(0, 200));
  const ran = await until(async () => model.requests().some((one) => one.includes(OWN_ROLE)), 60_000);
  check("a role file of the user's own wins over the plugin's", ran && !model.requests().some((one) => one.includes(PLUGIN_ROLE)));
  const titled = await until(async () => (await stage.run(stage.sidecar, ["relay"])).out.includes(renamed), 60_000);
  check("sidecar title names the conversation from inside it", titled, titled ? "" : (await stage.run(stage.sidecar, ["relay"])).out.slice(0, 400));
};

const lanesWork = async (stage: Stage): Promise<void> => {
  const artifacts = join(stage.config, "sidecar", "artifacts");
  mkdirSync(artifacts, { recursive: true });
  const stamped = join(artifacts, "by-hand.md");
  writeFileSync(stamped, "# By hand\n");
  const stamp = await stage.run(stage.sidecar, ["stamp", "by-hand", "--title", "By hand", "--state", "unassigned"]);
  check("sidecar stamp writes the stamp the lane reads", stamp.code === 0 && readFileSync(stamped, "utf8").includes("state:"), stamp.out.slice(0, 200));
  const title = await stage.run(stage.sidecar, ["title", "--help"]);
  check("sidecar title exists", title.code === 0, title.out.slice(0, 200));
  const relay = await stage.run(stage.sidecar, ["relay"]);
  check("sidecar relay lists conversations", relay.code === 0, relay.out.slice(0, 200));
};

const blocked = async (stage: Stage, model: StubModel): Promise<void> => {
  const settings = join(stage.config, "settings.json");
  const kept = readFileSync(settings, "utf8");
  const asked = (): number => model.requests().filter((one) => one.includes("/sidecar help")).length;
  const loaded = await stage.run(stage.sidecar, ["setup", "web"]);
  check("a loaded mod says nothing at setup and costs no model request", !loaded.out.includes("did not load") && asked() === 0, loaded.out.slice(0, 300));
  writeFileSync(settings, JSON.stringify({ ...(JSON.parse(kept) as object), disableAllHooks: true }));
  const setup = await stage.run(stage.sidecar, ["setup", "web"]);
  check("a mod a setting blocks says so at setup", /did not load/.test(setup.out) && setup.out.includes("allowManagedModsOnly") && asked() > 0, setup.out.slice(0, 400));
  writeFileSync(settings, kept);
};

const NEXT_VERSION = "9.9.9";

const nextRelease = (tarball: string, home: string): string => {
  const folder = join(home, "next-release");
  mkdirSync(folder, { recursive: true });
  execFileSync("tar", ["-xzf", tarball, "-C", folder]);
  const manifest = join(folder, "sidecar", ".claude-plugin", "plugin.json");
  const plugin = JSON.parse(readFileSync(manifest, "utf8")) as Record<string, unknown>;
  writeFileSync(manifest, JSON.stringify({ ...plugin, version: NEXT_VERSION }));
  const next = join(home, "next.tgz");
  execFileSync("tar", ["-czf", next, "-C", folder, "sidecar"]);
  return next;
};

const updates = async (stage: Stage, tarball: string): Promise<void> => {
  const kept = join(stage.config, "sidecar", "artifacts", "keep-me.md");
  writeFileSync(kept, "# Keep me\n");
  const config = readFileSync(join(stage.config, "sidecar", "config.json"), "utf8");
  stage.publish(nextRelease(tarball, stage.home));
  stage.gh.isInstalled(true);
  stage.gh.login();
  const logouts = (): number => stage.gh.calls().split("auth logout").length;
  const loggedOut = logouts();
  const { code, out } = await stage.run("/bin/sh", [installCommand()]);
  check("the same command updates", code === 0, code === 0 ? "" : out.slice(-500));
  const verb = await stage.run(stage.sidecar, ["update"]);
  check("sidecar update runs that command", verb.code === 0 && verb.out.includes("Installing the sidecar"), verb.out.slice(-300));
  const plugin = JSON.parse(readFileSync(join(stage.app, ".claude-plugin", "plugin.json"), "utf8")) as { version?: string };
  check("the new version is in place", plugin.version === NEXT_VERSION, plugin.version);
  check("the data stayed", existsSync(kept) && readFileSync(join(stage.config, "sidecar", "config.json"), "utf8") === config);
  check("a login it found stays logged in", stage.gh.isLoggedIn() && logouts() === loggedOut);
  check("the server is up on the new version", (await stage.run(stage.sidecar, ["status"])).code === 0);
};

const answering = async (stage: Stage, word: string): Promise<{ code: number; out: string }> => {
  const typed = `sleep 2; printf '${word}\\n'; sleep 3`;
  return stage.sh(`(${typed}) | script -q /dev/null "${stage.sidecar}" uninstall`);
};

const uninstalls = async (stage: Stage): Promise<void> => {
  const data = join(stage.config, "sidecar");
  const silent = await stage.run(stage.sidecar, ["uninstall"]);
  check("with nobody to ask, it keeps the data", existsSync(data) && silent.code === 0, silent.out.slice(0, 200));
  check("it took the app out", !existsSync(stage.app));
  check("it took the plugin link out", !existsSync(join(stage.config, "skills", "sidecar")));
  check("it took the command out", !existsSync(stage.sidecar));
  check("it took the LaunchAgent out", !existsSync(join(stage.home, "Library", "LaunchAgents", "local.sidecar.server.plist")));
  check("the server is down", !existsSync(join(stage.home, ".launchd-pid")));
};

const uninstallAsks = async (stage: Stage, tarball: string): Promise<void> => {
  stage.publish(tarball);
  stage.gh.login();
  await stage.run("/bin/sh", [installCommand()]);
  const data = join(stage.config, "sidecar");
  const no = await answering(stage, "n");
  check("uninstall asks, and the question names the projects", no.out.includes(FIRST) && no.out.includes(data), no.out.slice(0, 300));
  check("a no keeps the data", existsSync(data));
  stage.publish(tarball);
  await stage.run("/bin/sh", [installCommand()]);
  await answering(stage, "y");
  check("a yes takes the data too", !existsSync(data));
  check("nothing is left in ~/.sidecar", !existsSync(join(stage.home, ".sidecar")));
};

interface RealMac {
  files: Record<string, number>;
  listener: string;
}

const REAL = [
  join(homedir(), ".claude", "sidecar", "config.json"),
  join(homedir(), "Library", "LaunchAgents", "local.sidecar.server.plist"),
];

const realMac = (): RealMac => ({
  files: Object.fromEntries(REAL.map((file) => [file, existsSync(file) ? statSync(file).mtimeMs : 0])),
  listener: spawnSync("lsof", ["-nP", "-iTCP:4747", "-sTCP:LISTEN", "-t"], { encoding: "utf8" }).stdout.trim(),
});

rolesAreGeneric();
const names = Names.scan(ROOT, Names.tracked(ROOT));
check("the tree names nobody outside LICENSE and plugin.json", !names.length, names.slice(0, 5).map(({ file, line, word }) => `${file}:${line} ${word}`).join("; "));

const tarball = packaged() ?? Report.finish();

packageHolds(tarball);

const before = realMac();
const leave = await RenderQueue.take();
const model = await StubModel.start();
model.classifyWith(() => false);
const stage = InstallStage.start({ modelUrl: model.url, port: await IsolatedServer.freePort() });
const release = Leftovers.guard(stage.close);

stage.publish(tarball);
await installs(stage);
await firstProject(stage);
await lanesWork(stage);
await leadSettles(stage, model);
await ownRoleWins(stage, model);
await blocked(stage, model);
await updates(stage, tarball);
await uninstalls(stage);
await uninstallAsks(stage, tarball);

stage.close();
release();
model.close();
leave();

const after = realMac();
check("the real Mac did not move", JSON.stringify(before) === JSON.stringify(after), JSON.stringify(after).slice(0, 200));
Report.finish();

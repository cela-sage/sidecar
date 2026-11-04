import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;
const run = promisify(execFile);

const model = await StubModel.start();
let letAgentGo: (() => void) | undefined;
const agentHeld = new Promise<void>((done) => (letAgentGo = done));
let letTurnGo: (() => void) | undefined;
let turnHeld: Promise<void> | undefined;
const proxy = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", async () => {
    const body = Buffer.concat(chunks);
    const isMain = body.includes("start a workflow");
    if (body.includes("HOLDME") && !isMain) await agentHeld;
    if (body.includes("HOLDFIRST") && !isMain && turnHeld) await turnHeld;
    if (isMain && turnHeld && body.includes("sheet-run")) await turnHeld;
    const answer = await fetch(`${model.url}${req.url}`, {
      body: body.length ? body : undefined,
      headers: { "content-type": "application/json" },
      method: req.method,
    });
    res.writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "application/json" });
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
});
await new Promise<void>((done) => proxy.listen(0, "localhost", done));
const real = await IsolatedServer.start({ modelUrl: `http://localhost:${(proxy.address() as { port: number }).port}` });
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const js = (value: unknown): string => JSON.stringify(value);
const cli = async (...args: string[]): Promise<string> =>
  run(real.claude, args, { cwd: real.cwd, env, timeout: 60_000 }).then(
    ({ stdout }) => stdout,
    (error: { stdout?: string; stderr?: string }) => `${error.stdout ?? ""}${error.stderr ?? ""}`,
  );

const fakeOauthMcp = async (): Promise<{ url: string; close: () => void }> => {
  let base = "";
  const http = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const path = new URL(req.url ?? "/", base);
      const json = (status: number, body: object, headers: Record<string, string> = {}): void => {
        res.writeHead(status, { "content-type": "application/json", ...headers });
        res.end(JSON.stringify(body));
      };
      if (path.pathname.startsWith("/.well-known/oauth-protected-resource"))
        return json(200, { resource: `${base}/mcp`, authorization_servers: [base] });
      if (path.pathname === "/.well-known/oauth-authorization-server")
        return json(200, {
          issuer: base,
          authorization_endpoint: `${base}/authorize`,
          token_endpoint: `${base}/token`,
          registration_endpoint: `${base}/register`,
          response_types_supported: ["code"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: ["none"],
        });
      if (path.pathname === "/register")
        return json(201, {
          ...(JSON.parse(Buffer.concat(chunks).toString() || "{}") as object),
          client_id: "sheet-client",
          token_endpoint_auth_method: "none",
        });
      if (path.pathname === "/authorize") {
        const back = new URL(path.searchParams.get("redirect_uri") ?? base);
        back.searchParams.set("code", "sheet-code");
        back.searchParams.set("state", path.searchParams.get("state") ?? "");
        res.writeHead(302, { location: back.toString() });
        return res.end();
      }
      if (path.pathname === "/token")
        return json(200, { access_token: "sheet-token", token_type: "Bearer", expires_in: 3600, refresh_token: "r" });
      if (path.pathname !== "/mcp" && path.pathname !== "/plain") return json(404, {});
      if (path.pathname === "/mcp" && req.headers.authorization !== "Bearer sheet-token")
        return json(
          401,
          { error: "unauthorized" },
          {
            "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"`,
          },
        );
      if (req.method !== "POST") return json(405, {});
      const rpc = JSON.parse(Buffer.concat(chunks).toString() || "{}") as {
        id?: number;
        method?: string;
        params?: { protocolVersion?: string };
      };
      if (typeof rpc.id !== "number") {
        res.writeHead(202);
        return res.end();
      }
      if (rpc.method === "initialize")
        return json(200, {
          jsonrpc: "2.0",
          id: rpc.id,
          result: {
            protocolVersion: rpc.params?.protocolVersion ?? "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "oauthy", version: "1.0.0" },
          },
        });
      if (rpc.method === "tools/list")
        return json(200, {
          jsonrpc: "2.0",
          id: rpc.id,
          result: { tools: [{ name: "ping", description: "Answers pong.", inputSchema: { type: "object" } }] },
        });
      return json(200, { jsonrpc: "2.0", id: rpc.id, result: {} });
    });
  });
  await new Promise<void>((done) => http.listen(0, "localhost", done));
  base = `http://localhost:${(http.address() as { port: number }).port}`;
  return { url: `${base}/mcp`, close: () => http.close() };
};

const market = join(real.home, "market");
const writeAlpha = (version: string): void => {
  const root = join(market, "alpha");
  for (const folder of [
    join(market, ".claude-plugin"),
    join(root, ".claude-plugin"),
    join(root, "skills", "alpha-skill"),
  ])
    mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(market, ".claude-plugin", "marketplace.json"),
    js({
      name: "localmarket",
      owner: { name: "check" },
      plugins: [{ name: "alpha", source: "./alpha", description: "The alpha plugin", version }],
    }),
  );
  writeFileSync(
    join(root, ".claude-plugin", "plugin.json"),
    js({ name: "alpha", version, description: `alpha ${version}` }),
  );
  writeFileSync(
    join(root, "skills", "alpha-skill", "SKILL.md"),
    `---\nname: alpha-skill\ndescription: A skill of alpha.\n---\nDo nothing.\n`,
  );
};
const writeFolderPlugin = (name: string): void => {
  const root = join(real.config, "skills", name);
  mkdirSync(join(root, ".claude-plugin"), { recursive: true });
  writeFileSync(
    join(root, ".claude-plugin", "plugin.json"),
    js({ name, version: "0.1.0", description: `${name} from a folder` }),
  );
};
const settingsFile = join(real.config, "settings.json");
const editSettings = (change: (settings: Record<string, unknown>) => void): void => {
  const settings = JSON.parse(readFileSync(settingsFile, "utf8")) as Record<string, unknown>;
  change(settings);
  writeFileSync(settingsFile, JSON.stringify(settings, undefined, 2));
};

let oauth: { url: string; close: () => void } | undefined;

try {
  writeAlpha("1.0.0");
  await cli("plugin", "marketplace", "add", market);
  writeFolderPlugin("sidecar");
  writeFolderPlugin("beta");
  const one = await BgSession.start(real, "[Cela] IC conv sheets");
  const own = await openPage(cdp);
  await own.openDocked(real.url, `/c/${one.key}`);
  await until(() => own.run<boolean>(`document.readyState === "complete"`));
  await sleep(1500);

  const stores = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()]`;
  const send = (line: string): Promise<unknown> => {
    const [name = "", ...args] = line.slice(1).split(" ");
    return own.run(
      `${stores}.find((one) => one.switchMode).run(location.pathname.split('/')[2], ${js({ name, args: args.join(" ") })})`,
    );
  };
  const sheet = (title: string): string => `document.querySelector('[role="dialog"][aria-label=${js(title)}]')`;
  const opens = async (line: string, title: string): Promise<boolean> => {
    await send(line);
    return until(() => own.run<boolean>(`!!${sheet(title)}`));
  };
  const textOf = (title: string): Promise<string> => own.run<string>(`${sheet(title)}?.textContent ?? ""`);
  const rowEl = (title: string, name: string): string =>
    `[...${sheet(title)}.querySelectorAll(".row")].find((one) => one.querySelector(".name")?.textContent === ${js(name)})`;
  const rowText = (title: string, name: string): Promise<string> =>
    own.run<string>(`${rowEl(title, name)}?.textContent ?? ""`);
  const press = (title: string, name: string, label: string): Promise<boolean> =>
    own.run<boolean>(
      `(() => { const button = [...(${rowEl(title, name)}?.querySelectorAll("button") ?? [])].find((one) => one.textContent.trim() === ${js(label)}); button?.click(); return !!button; })()`,
    );
  const flip = (title: string, name: string): Promise<unknown> =>
    own.run(`${rowEl(title, name)}?.querySelector('[role="switch"]')?.click()`);
  const isOn = (title: string, name: string): Promise<string | undefined> =>
    own.run<string | undefined>(
      `${rowEl(title, name)}?.querySelector('[role="switch"]')?.getAttribute("aria-checked")`,
    );
  const tab = (title: string, label: string): Promise<unknown> =>
    own.run(
      `[...${sheet(title)}.querySelectorAll('[role="tab"]')].find((one) => one.textContent.includes(${js(label)}))?.click()`,
    );
  const searchFor = (title: string, text: string): Promise<unknown> =>
    own.run(
      `(() => { const input = ${sheet(title)}.querySelector("input"); input.value = ${js(text)}; input.dispatchEvent(new Event("input", { bubbles: true })); })()`,
    );
  const closeBy = (title: string): Promise<unknown> =>
    own.run(`${sheet(title)}.querySelector('[aria-label="Close"]').click()`);
  const closed = (title: string): Promise<boolean> => until(() => own.run<boolean>(`!${sheet(title)}`));
  const post = (path: string, body: object, origin?: string): Promise<number> =>
    fetch(`${real.loopback}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
      body: js(body),
    }).then((reply) => reply.status);
  const sessionsOf = async (): Promise<{ key: string; status?: string; waitingFor?: string }[]> =>
    (await fetch(`${real.loopback}/api/sessions`)).json() as Promise<
      { key: string; status?: string; waitingFor?: string }[]
    >;

  console.log("--- /plugin");
  check("a bare /plugin opens the sheet with no terminal", await opens("/plugin", "Plugins"));
  check(
    "and the session stays free of a dialog",
    (await sessionsOf()).find((row) => row.key === one.key)?.waitingFor !== "dialog open",
  );
  await until(async () => (await textOf("Plugins")).includes("beta"), 30_000);
  check(
    "the sidecar's own row has a lock and a switch that stays",
    await own.run<boolean>(
      `!!${rowEl("Plugins", "sidecar")}.querySelector('[aria-label="Locked"]') && ${rowEl("Plugins", "sidecar")}.querySelector('[role="switch"]').getAttribute("aria-disabled") === "true"`,
    ),
  );
  const lockedBefore = await isOn("Plugins", "sidecar");
  await flip("Plugins", "sidecar");
  await sleep(600);
  check("a press on the lock does nothing", (await isOn("Plugins", "sidecar")) === lockedBefore);
  const folderText = await rowText("Plugins", "beta");
  check(
    "a folder plugin says where it loads from and what to do",
    folderText.includes("so it has no Update or Uninstall") && folderText.includes(join(real.config, "skills", "beta")),
    folderText,
  );
  check(
    "and offers Reload, with no Update or Uninstall",
    folderText.includes("Reload") && !/Update(?! or)/.test(folderText.replace("no Update or Uninstall", "")),
  );
  await flip("Plugins", "beta");
  check(
    "its switch turns it off through the CLI",
    await until(
      async () =>
        (await cli("plugin", "list", "--json")).includes('"id": "beta@skills-dir"') &&
        (await isOn("Plugins", "beta")) === "false",
    ),
    await isOn("Plugins", "beta"),
  );
  check("and Disable raises no prompt", !real.owner.asked().length, real.owner.asked().join(" | "));
  real.owner.answers(2);
  await flip("Plugins", "beta");
  check(
    "Enable asks for the fingerprint, naming the plugin",
    await until(async () => real.owner.asked().at(-1) === "turn on beta@skills-dir, in All projects"),
    real.owner.asked().join(" | "),
  );
  check(
    "and a cancel says it stays off",
    await until(async () =>
      (await rowText("Plugins", "beta")).includes("It stays off, because you cancelled Touch ID."),
    ),
    await rowText("Plugins", "beta"),
  );
  check(
    "and nothing changed",
    (await isOn("Plugins", "beta")) === "false" &&
      /"id": "beta@skills-dir"[\s\S]*?"enabled": false/.test(await cli("plugin", "list", "--json")),
  );
  real.owner.answers(0);
  await flip("Plugins", "beta");
  check(
    "the fingerprint turns it on",
    await until(async () => (await isOn("Plugins", "beta")) === "true"),
    await rowText("Plugins", "beta"),
  );
  check(
    "and the refusal goes",
    !(await rowText("Plugins", "beta")).includes("It stays off"),
    await rowText("Plugins", "beta"),
  );

  await tab("Plugins", "Discover");
  await sleep(200);
  check(
    "Discover cuts its long list and says so",
    (await textOf("Plugins")).includes("so search for the rest"),
    (await textOf("Plugins")).slice(-120),
  );
  await searchFor("Plugins", "The alpha plugin");
  await until(async () => (await textOf("Plugins")).includes("alpha"));
  check(
    "Discover has the marketplace's plugin with Install",
    (await rowText("Plugins", "alpha")).includes("The alpha plugin") &&
      (await rowText("Plugins", "alpha")).includes("Install"),
    (await textOf("Plugins")).slice(0, 300),
  );
  await press("Plugins", "alpha", "Install");
  await until(() => own.run<boolean>(`!!document.querySelector('[aria-label="Where it installs"]')`));
  const where = await own.run<string>(`document.querySelector('[aria-label="Where it installs"]')?.textContent ?? ""`);
  check(
    "Install asks for whom, by the terminal's three scopes",
    [
      "All projects",
      "--scope user",
      "This project, shared",
      "--scope project",
      "This project, only you",
      "--scope local",
    ].every((one) => where.includes(one)),
    where,
  );
  const pickAll = (): Promise<unknown> =>
    own.run(`[...document.querySelectorAll('[aria-label="Where it installs"] [role="menuitem"]')][0].click()`);
  real.owner.answers(2);
  await pickAll();
  check(
    "Install asks for the fingerprint, naming the plugin and for whom",
    await until(async () => real.owner.asked().at(-1) === "install alpha@localmarket, in All projects"),
    real.owner.asked().join(" | "),
  );
  check(
    "a cancel says it isn't installed",
    await until(async () =>
      (await rowText("Plugins", "alpha")).includes("It isn't installed, because you cancelled Touch ID."),
    ),
    await rowText("Plugins", "alpha"),
  );
  check("and nothing is installed", !(await cli("plugin", "list", "--json")).includes("alpha@localmarket"));
  real.owner.answers(0);
  real.owner.hangs();
  await press("Plugins", "alpha", "Install");
  await until(() => own.run<boolean>(`!!document.querySelector('[aria-label="Where it installs"]')`));
  await pickAll();
  check(
    "while the prompt is up the row says so",
    await until(async () => (await rowText("Plugins", "alpha")).includes("Waiting for your fingerprint")),
    await rowText("Plugins", "alpha"),
  );
  real.owner.answersAgain();
  check(
    "the row lands in Installed, marked, and says what Reload does",
    await until(
      async () =>
        (await rowText("Plugins", "alpha")).includes("It loads in new sessions, and Reload brings it into this one."),
      60_000,
    ),
    await rowText("Plugins", "alpha"),
  );
  check(
    "the CLI has it for the user",
    /"id": "alpha@localmarket"[\s\S]*?"scope": "user"/.test(await cli("plugin", "list", "--json")),
  );
  check(
    "it sits at the top of the list",
    await own.run<boolean>(`[...${sheet("Plugins")}.querySelectorAll(".row .name")][0].textContent === "alpha"`),
  );

  const askedAtInstall = real.owner.asked().length;
  const toolsBefore = model.read().length;
  await press("Plugins", "alpha", "Reload");
  check(
    "Reload runs /reload-plugins in this conversation",
    await until(() => Promise.resolve(one.transcript().includes("reload-plugins"))),
  );
  check("and starts no turn", model.read().length === toolsBefore);

  await own.run(`${rowEl("Plugins", "alpha")}.querySelector(".main").click()`);
  check(
    "a press on the row says what it adds and what it costs",
    await until(
      async () =>
        /Skills\s*alpha-skill/.test(await rowText("Plugins", "alpha")) &&
        (await rowText("Plugins", "alpha")).includes("tokens in every session"),
      30_000,
    ),
    await rowText("Plugins", "alpha"),
  );

  writeAlpha("1.1.0");
  await press("Plugins", "alpha", "Update");
  check(
    "Update says what it moved from, with no market step of the user's",
    await until(async () => (await rowText("Plugins", "alpha")).includes("Updated from 1.0.0"), 60_000),
    await rowText("Plugins", "alpha"),
  );
  check("and the row carries the new version", (await rowText("Plugins", "alpha")).includes("1.1.0"));

  await press("Plugins", "alpha", "Uninstall");
  const asking = await rowText("Plugins", "alpha");
  check(
    "Uninstall asks on its row, and says what stops",
    asking.includes("Back") && asking.includes("Its skills and hooks stop in new sessions"),
    asking,
  );
  check(
    "Back does nothing to it",
    (await press("Plugins", "alpha", "Back")) && (await cli("plugin", "list", "--json")).includes("alpha@localmarket"),
  );
  await press("Plugins", "alpha", "Uninstall");
  await press("Plugins", "alpha", "Uninstall");
  check(
    "the second Uninstall takes it out through the CLI",
    await until(async () => !(await cli("plugin", "list", "--json")).includes("alpha@localmarket"), 60_000),
  );
  check(
    "and the row says a reload stops it",
    await until(async () => (await rowText("Plugins", "alpha")).includes("a reload stops it")),
  );
  check(
    "Reload, Update and Uninstall raised no prompt",
    real.owner.asked().length === askedAtInstall,
    real.owner.asked().join(" | "),
  );

  await searchFor("Plugins", "nothingmatchesthis");
  check(
    "a search that matches nothing says so",
    await until(async () => (await textOf("Plugins")).includes("No plugin matches nothingmatchesthis")),
  );
  await own.run(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
  if (await own.run<boolean>(`!!${sheet("Plugins")}`)) await closeBy("Plugins");
  check("it closes", await closed("Plugins"));
  check(
    "the install routes refuse no Origin and another Origin",
    (await post(`/api/sessions/${one.key}/plugins`, { act: "install", id: "alpha@localmarket", scope: "user" })) ===
      403 &&
      (await post(
        `/api/sessions/${one.key}/plugins`,
        { act: "install", id: "alpha@localmarket", scope: "user" },
        "http://evil.example",
      )) === 403,
  );
  check(
    "and a flag can't pass as an id",
    (await post(`/api/sessions/${one.key}/plugins`, { act: "install", id: "--evil@x", scope: "user" }, real.url)) ===
      400,
  );
  check(
    "none of those three raised a prompt",
    real.owner.asked().length === askedAtInstall,
    real.owner.asked().join(" | "),
  );
  real.owner.answers(2);
  check(
    "a caller faking the page's Origin still meets the fingerprint",
    (await post(
      `/api/sessions/${one.key}/plugins`,
      { act: "install", id: "alpha@localmarket", scope: "user" },
      real.url,
    )) === 403 &&
      real.owner.asked().at(-1) === "install alpha@localmarket, in All projects" &&
      !(await cli("plugin", "list", "--json")).includes("alpha@localmarket"),
  );
  real.owner.answers(0);

  console.log("--- /mcp");
  check("/mcp opens the sheet", await opens("/mcp", "MCP servers"));
  check(
    "no servers says so",
    await until(
      async () =>
        (await textOf("MCP servers")).includes("No MCP servers yet. Add one with claude mcp add in a terminal."),
      30_000,
    ),
    await textOf("MCP servers"),
  );
  await closeBy("MCP servers");
  await closed("MCP servers");
  oauth = await fakeOauthMcp();
  await cli("mcp", "add", "--scope", "user", "--transport", "http", "deadone", "http://localhost:9/mcp");
  await cli("mcp", "add", "--scope", "user", "--transport", "http", "oauthy", oauth.url);
  await cli("mcp", "add", "--scope", "user", "--transport", "http", "plainone", oauth.url.replace("/mcp", "/plain"));
  const withServers = await BgSession.start(real, "[Cela] IC conv mcp");
  await cli("mcp", "add", "--scope", "user", "--transport", "http", "lateone", oauth.url.replace("/mcp", "/plain"));
  await sleep(8000);
  await own.go(`/c/${withServers.key}`);
  await sleep(1500);
  check("it opens on the conversation with servers", await opens("/mcp", "MCP servers"));
  await until(async () => (await textOf("MCP servers")).includes("deadone"), 60_000);
  const names = await own.run<string[]>(
    `[...${sheet("MCP servers")}.querySelectorAll(".row .name")].map((one) => one.textContent)`,
  );
  check("a problem comes first", names[0] === "deadone", js(names));
  check(
    "a failed server says so and offers Reconnect",
    (await rowText("MCP servers", "deadone")).includes("Failed to connect") &&
      (await rowText("MCP servers", "deadone")).includes("Reconnect"),
    await rowText("MCP servers", "deadone"),
  );
  check(
    "a server that needs a login offers Log in",
    (await rowText("MCP servers", "oauthy")).includes("Needs authentication") &&
      (await rowText("MCP servers", "oauthy")).includes("Log in"),
    await rowText("MCP servers", "oauthy"),
  );

  await press("MCP servers", "deadone", "Reconnect");
  check(
    "a failed Reconnect says why, in the row",
    await until(
      async () => (await rowText("MCP servers", "deadone")).includes("Failed to reconnect to deadone"),
      60_000,
    ),
    await rowText("MCP servers", "deadone"),
  );

  const turnsBefore = model.read().length;
  await own.run(`window.opened = []; window.open = (url) => { window.opened.push(url); return null; }`);
  await press("MCP servers", "oauthy", "Log in");
  check(
    "Log in opens the login page and the row waits",
    await until(async () => (await rowText("MCP servers", "oauthy")).includes("Finish in your browser"), 30_000),
    await rowText("MCP servers", "oauthy"),
  );
  const page = await own.run<string>(`window.opened[0] ?? ""`);
  check("the page is the server's own", page.includes("/authorize"), page.slice(0, 80));
  check(
    "Open again opens the same page",
    (await press("MCP servers", "oauthy", "Open again")) && (await own.run<string>(`window.opened[1]`)) === page,
  );
  await fetch(page, { redirect: "follow" }).catch(() => undefined);
  check(
    "once the browser lands, the row says logged in, with no terminal",
    await until(
      async () =>
        (await rowText("MCP servers", "oauthy")).includes("Logged in, and its tools are in this session now."),
      30_000,
    ),
    await rowText("MCP servers", "oauthy"),
  );
  check("and it reads Connected", (await rowText("MCP servers", "oauthy")).includes("Connected"));
  check("none of it started a turn", model.read().length === turnsBefore);

  const lateText = await rowText("MCP servers", "lateone");
  check(
    "a server added after the session started says so and has no switch",
    lateText.includes("Not in this session") &&
      lateText.includes("It was added after this session started") &&
      !(await own.run<boolean>(`!!${rowEl("MCP servers", "lateone")}.querySelector('[role="switch"]')`)),
    lateText,
  );

  await flip("MCP servers", "oauthy");
  check(
    "the switch disables it for this project",
    await until(async () => (await rowText("MCP servers", "oauthy")).includes("Off in this project"), 30_000),
    await rowText("MCP servers", "oauthy"),
  );
  const offKey = await own.run<boolean>(
    `!!${rowEl("MCP servers", "oauthy")}.querySelector('[role="switch"][aria-checked="false"]')`,
  );
  check("its switch reads off and it keeps its row", offKey, await rowText("MCP servers", "oauthy"));
  await closeBy("MCP servers");
  await closed("MCP servers");
  await opens("/mcp", "MCP servers");
  check(
    "and it still reads off when the sheet opens again",
    await until(async () => (await rowText("MCP servers", "oauthy")).includes("Off in this project"), 30_000),
    await textOf("MCP servers"),
  );
  const offLast = await own.run<string[]>(
    `[...${sheet("MCP servers")}.querySelectorAll(".row .name")].map((one) => one.textContent)`,
  );
  check(
    "and it sits last, after a connected one",
    offLast.at(-1) === "oauthy" && (await rowText("MCP servers", "plainone")).includes("Connected"),
    js(offLast),
  );
  await flip("MCP servers", "oauthy");
  check(
    "and enables it again",
    await until(async () => (await rowText("MCP servers", "oauthy")).includes("Connected"), 30_000),
    await rowText("MCP servers", "oauthy"),
  );
  await closeBy("MCP servers");
  await closed("MCP servers");
  const justStarted = await BgSession.start(real, "[Cela] IC conv mcp fresh");
  await own.go(`/c/${justStarted.key}`);
  await until(() => own.run<boolean>(`!!${stores}.find((one) => one.switchMode)`));
  await opens("/mcp", "MCP servers");
  check(
    "a server still connecting when the sheet opens reads Connected once it has, with no reopening",
    await until(async () => (await rowText("MCP servers", "lateone")).includes("Connected"), 30_000),
    await rowText("MCP servers", "lateone"),
  );
  await closeBy("MCP servers");
  await closed("MCP servers");
  await own.go(`/c/${withServers.key}`);
  await sleep(1500);
  check(
    "the mcp route refuses no Origin",
    (await post(`/api/sessions/${withServers.key}/mcp`, { act: "login", server: "oauthy" })) === 403,
  );

  console.log("--- /hooks");
  check("/hooks opens", await opens("/hooks", "Hooks"));
  check(
    "none says so",
    await until(async () => (await textOf("Hooks")).includes("No hooks in your settings.")),
    await textOf("Hooks"),
  );
  await closeBy("Hooks");
  await closed("Hooks");
  const longHook = `echo ${"a-long-command ".repeat(12).trim()}`;
  editSettings((settings) => {
    settings.hooks = {
      SessionStart: [
        { matcher: "clear", hooks: [{ type: "command", command: "true" }] },
        { hooks: [{ type: "command", command: longHook }] },
      ],
      Stop: [{ hooks: [{ type: "command", command: "true # sheet stop" }] }],
    };
  });
  mkdirSync(join(real.cwd, ".claude"), { recursive: true });
  writeFileSync(
    join(real.cwd, ".claude", "settings.local.json"),
    js({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "true # only me" }] }] } }),
  );
  await opens("/hooks", "Hooks");
  await until(async () => (await textOf("Hooks")).includes("SessionStart"));
  const hooks = await textOf("Hooks");
  check(
    "the hooks sit by event, with their count",
    /SessionStart\s*2/.test(hooks) && /Stop\s*1/.test(hooks),
    hooks.slice(0, 200),
  );
  check(
    "a matcher and where it lives read on the row",
    hooks.includes("clear") && hooks.includes("All projects") && hooks.includes("Only you"),
  );
  check("it says it only reads them", hooks.includes("this list only reads them"));
  await own.run(
    `[...${sheet("Hooks")}.querySelectorAll(".row")].find((one) => one.textContent.includes("a-long-command")).querySelector("button").click()`,
  );
  check(
    "Read all shows the whole command",
    await until(() => own.run<boolean>(`${sheet("Hooks")}.querySelector(".block")?.textContent === ${js(longHook)}`)),
  );
  await searchFor("Hooks", "only me");
  check(
    "the search reads the command",
    await until(
      async () => !(await textOf("Hooks")).includes("SessionStart") && (await textOf("Hooks")).includes("PreToolUse"),
    ),
  );
  await closeBy("Hooks");
  await closed("Hooks");
  editSettings((settings) => {
    delete settings.hooks;
  });
  rmSync(join(real.cwd, ".claude", "settings.local.json"));

  console.log("--- /tasks");
  const tasksKey = withServers.key;
  check("/tasks opens", await opens("/tasks", "Tasks"));
  check(
    "none says so",
    await until(async () => (await textOf("Tasks")).includes("Nothing runs in the background.")),
    await textOf("Tasks"),
  );
  const sleeper = "sleep 601";
  const isSleeping = async (): Promise<boolean> =>
    run("pgrep", ["-f", sleeper]).then(
      () => true,
      () => false,
    );
  model.callNext({ name: "Bash", input: { command: sleeper, description: "a long build", run_in_background: true } });
  await withServers.say("start a task");
  check("the command starts", await until(isSleeping, 30_000));
  await until(async () => (await sessionsOf()).find((row) => row.key === tasksKey)?.status === "idle", 30_000);
  check(
    "after the turn the row has its description, the command and Stop",
    await until(
      async () =>
        /a long build/.test(await textOf("Tasks")) &&
        (await textOf("Tasks")).includes(sleeper) &&
        (await textOf("Tasks")).includes("Running") &&
        (await textOf("Tasks")).includes("Stop"),
      20_000,
    ),
    await textOf("Tasks"),
  );
  await press("Tasks", "a long build", "Stop");
  check("Stop kills it", await until(async () => !(await isSleeping()), 20_000));
  check(
    "and the row reads Stopped, with no Stop",
    await until(
      async () =>
        (await rowText("Tasks", "a long build")).includes("Stopped") &&
        !(await own.run<boolean>(`!!${rowEl("Tasks", "a long build")}.querySelector("button")`)),
      20_000,
    ),
    await rowText("Tasks", "a long build"),
  );

  editSettings((settings) => {
    settings.permissions = { ...(settings.permissions as object), allow: ["Bash"] };
  });
  await sleep(2500);
  const midTurn = "sleep 602";
  const isMidSleeping = async (): Promise<boolean> =>
    run("pgrep", ["-f", midTurn]).then(
      () => true,
      () => false,
    );
  model.callNext({ name: "Bash", input: { command: midTurn, description: "a second build", run_in_background: true } });
  model.callNext({ name: "Bash", input: { command: "perl -e 'sleep 25'", description: "the turn stays open" } });
  await withServers.say("start another task and keep going");
  await until(isMidSleeping, 30_000);
  check(
    "during the turn the row is the command, and the description is to come",
    await until(
      async () =>
        (await textOf("Tasks")).includes(midTurn) &&
        (await textOf("Tasks")).includes("Its description comes when this turn ends."),
      20_000,
    ),
    await textOf("Tasks"),
  );
  check(
    "and the model has not finished that turn",
    !withServers.transcript().includes("the turn stays open") ||
      !(await textOf("Tasks")).includes("the turn stays open"),
  );
  const midPressed = await press("Tasks", midTurn, "Stop");
  const midAt = Date.now();
  const midStopped = await until(async () => !(await isMidSleeping()), 20_000);
  check(
    "Stop works during the turn",
    midStopped,
    `pressed ${midPressed}, ${Date.now() - midAt} ms, ${await textOf("Tasks")} | ${await run("pgrep", [
      "-fl",
      midTurn,
    ]).then(
      ({ stdout }) => stdout,
      () => "none",
    )}`,
  );
  await until(async () => (await sessionsOf()).find((row) => row.key === tasksKey)?.status === "idle", 30_000);
  await closeBy("Tasks");
  await closed("Tasks");
  check("the stop route refuses no Origin", (await post(`/api/sessions/${tasksKey}/background/x/stop`, {})) === 403);

  console.log("--- /workflows");
  const projectDir = join(real.config, "projects", real.cwd.replace(/[^a-zA-Z0-9]/g, "-"));
  check("/workflows opens", await opens("/workflows", "Workflows"));
  check(
    "none says so",
    await until(async () => (await textOf("Workflows")).includes("No workflow ran in this project.")),
    await textOf("Workflows"),
  );
  const script = `export const meta = { name: 'sheet-run', description: 'a sheet workflow', phases: [{ title: 'One' }, { title: 'Two' }] }\nphase('One')\nawait agent('HOLDFIRST say one', { label: 'first', phase: 'One' })\nphase('Two')\nconst said = await agent('HOLDME say ok', { label: 'holder', phase: 'Two' })\nreturn { said }`;
  editSettings((settings) => {
    settings.permissions = { ...(settings.permissions as object), allow: ["Bash", "Workflow", "Agent"] };
  });
  await sleep(2500);
  model.callNext({ name: "Workflow", input: { script } });
  turnHeld = new Promise<void>((done) => (letTurnGo = done));
  await withServers.say("start a workflow");
  check(
    "during the turn a running workflow has a row with no name",
    await until(async () => (await rowText("Workflows", "A workflow")).includes("Running"), 40_000),
    await textOf("Workflows"),
  );
  check(
    "and says its name and Stop come when this turn ends",
    (await rowText("Workflows", "A workflow")).includes("Its name and Stop come when this turn ends."),
  );
  check(
    "its Stop is dim, with the reason in its tip",
    await own.run<boolean>(
      `${rowEl("Workflows", "A workflow")}.querySelector("button")?.dataset.tip === "You can stop it when this turn ends"`,
    ),
  );
  turnHeld = undefined;
  letTurnGo?.();
  await until(async () => (await sessionsOf()).find((row) => row.key === tasksKey)?.status === "idle", 40_000);
  check(
    "after the turn it has its name and Stop",
    await until(async () => (await rowText("Workflows", "sheet-run")).includes("Stop"), 20_000),
    await textOf("Workflows"),
  );
  const flowText = await rowText("Workflows", "sheet-run");
  check("with its agents by phase", /One/.test(flowText) && /Two/.test(flowText), flowText);
  await press("Workflows", "sheet-run", "Stop");
  check(
    "Stop reads Stopped",
    await until(async () => (await textOf("Workflows")).includes("Stopped"), 20_000),
    await textOf("Workflows"),
  );
  letAgentGo?.();
  check(
    "the run lands in the project's history",
    await until(async () => (await textOf("Workflows")).includes("Earlier in this project"), 30_000),
    await textOf("Workflows"),
  );
  check(
    "and nothing reads as running any more",
    await until(
      async () =>
        !(await textOf("Workflows")).includes("This conversation") && !(await textOf("Workflows")).includes("Running"),
      20_000,
    ),
    await textOf("Workflows"),
  );

  const failedAt = join(projectDir, "fixture-session", "workflows");
  mkdirSync(failedAt, { recursive: true });
  writeFileSync(
    join(failedAt, "wf_fixture.json"),
    js({
      runId: "wf_fixture",
      workflowName: "failed-run",
      summary: "A run that failed",
      status: "failed",
      startTime: Date.parse("2026-06-02T10:00:00Z"),
      agentCount: 2,
      durationMs: 960_000,
      error: "agent({schema}): subagent completed without calling StructuredOutput",
      workflowProgress: [
        { type: "workflow_phase", title: "Design" },
        { type: "workflow_agent", label: "design:A", phaseTitle: "Design", state: "done", durationMs: 180_000 },
        { type: "workflow_agent", label: "design:B", phaseTitle: "Design", state: "error", durationMs: 120_000 },
      ],
    }),
  );
  await until(async () => (await textOf("Workflows")).includes("failed-run"));
  check(
    "a past run has its date, agents and time",
    (await rowText("Workflows", "failed-run")).includes("2 Jun · 2 agents · 16 min"),
    await rowText("Workflows", "failed-run"),
  );
  check("and reads Failed", (await rowText("Workflows", "failed-run")).includes("Failed"));
  await own.run(`${rowEl("Workflows", "failed-run")}.querySelector(".main").click()`);
  const failedText = await rowText("Workflows", "failed-run");
  check(
    "opened, it says why and lists its agents",
    (await until(async () =>
      (await rowText("Workflows", "failed-run")).includes("without calling StructuredOutput"),
    )) && (await rowText("Workflows", "failed-run")).includes("design:A"),
    failedText,
  );
  await closeBy("Workflows");
  await closed("Workflows");

  console.log("--- /feedback");
  check(
    "/feedback with words opens with them typed",
    (await opens("/feedback the dock lost its scroll", "Feedback")) &&
      (await own.run<string>(`${sheet("Feedback")}.querySelector("textarea").value`)) === "the dock lost its scroll",
  );
  check(
    "it warns what it is",
    (await textOf("Feedback")).includes("This goes to Anthropic, so leave out anything private."),
  );
  await own.run(
    `[...${sheet("Feedback")}.querySelectorAll("button")].find((one) => one.textContent.trim() === "Send").click()`,
  );
  check(
    "a report Claude Code refuses keeps the words and says so",
    await until(
      async () => (await textOf("Feedback")).includes("It did not send, so your words are still here."),
      40_000,
    ),
    await textOf("Feedback"),
  );
  check(
    "the words are still typed",
    (await own.run<string>(`${sheet("Feedback")}.querySelector("textarea").value`)) === "the dock lost its scroll",
  );
  await closeBy("Feedback");
  await closed("Feedback");
  check("/bug opens the same screen", await opens("/bug", "Feedback"));
  await own.run(
    `(() => { const real = globalThis.fetch; globalThis.fetch = (input, init) => String(input.url ?? input).endsWith("/api/feedback") ? Promise.resolve(new Response(JSON.stringify({ id: "7f3a91c0" }), { headers: { "content-type": "application/json" } })) : real(input, init); })()`,
  );
  await own.run(
    `(() => { const box = ${sheet("Feedback")}.querySelector("textarea"); box.value = "words"; box.dispatchEvent(new Event("input", { bubbles: true })); })()`,
  );
  await sleep(100);
  await own.run(
    `[...${sheet("Feedback")}.querySelectorAll("button")].find((one) => one.textContent.trim() === "Send").click()`,
  );
  check(
    "a sent report says so, with its ID",
    await until(
      async () =>
        (await textOf("Feedback")).includes("Sent to Anthropic") &&
        (await textOf("Feedback")).includes("Feedback ID 7f3a91c0"),
    ),
    await textOf("Feedback"),
  );
  await closeBy("Feedback");
  await closed("Feedback");
  check("the feedback route refuses no Origin", (await post("/api/feedback", { text: "x" })) === 403);
  check("no feedback left the sandbox", !existsSync(join(real.home, "feedback-sent")));
  check(
    "the session never went to a dialog",
    (await sessionsOf()).find((row) => row.key === tasksKey)?.waitingFor !== "dialog open",
  );
} finally {
  oauth?.close();
  letAgentGo?.();
  letTurnGo?.();
  proxy.closeAllConnections();
  proxy.close();
  cdp.close();
  chrome.stop();
  await real.close();
  model.close();
}
Report.finish();

import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { BlockedRow } from "../../shared/types/blocked.ts";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;
const MARK = "BLOCKME";

const model = await StubModel.start();
const real = await IsolatedServer.start({ modelUrl: model.url, mode: "auto" });
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

let honors = false;
model.classifyWith(({ action, seen }) => action.includes(MARK) && !(honors && seen.includes("Permission granted")));

try {
  const settingsFile = join(real.config, "settings.json");
  const permissionsNow = (): string =>
    JSON.stringify((JSON.parse(readFileSync(settingsFile, "utf8")) as { permissions?: unknown }).permissions);
  const permissionsAtStart = permissionsNow();
  const one = await BgSession.start(real, "[Cela] IC conv blocked one");
  const other = await BgSession.start(real, "[Cela] IC conv blocked two");
  const own = await openPage(cdp);
  await own.openDocked(real.url, `/c/${one.key}`);
  await until(() => own.run<boolean>(`document.readyState === "complete"`));
  await sleep(1500);

  const js = (value: unknown): string => JSON.stringify(value);
  const fromPage = (path: string, body: object = {}): Promise<string> =>
    own.run<string>(
      `fetch(${js(path)}, { method: "POST", headers: { "content-type": "application/json" }, body: ${js(JSON.stringify(body))} }).then((r) => r.text())`,
    );
  const say = (key: string, text: string): Promise<string> => fromPage(`/api/sessions/${key}/message`, { text });
  const rows = async (): Promise<BlockedRow[]> =>
    (await fetch(`${real.loopback}/api/blocked`)).json() as Promise<BlockedRow[]>;
  const rowOf = async (name: string): Promise<BlockedRow | undefined> =>
    (await rows()).find((row) => row.command.includes(`/${name}-${MARK}`));
  const isIdle = async (key: string): Promise<boolean> => {
    const sessions = (await (await fetch(`${real.loopback}/api/sessions`)).json()) as {
      key: string;
      status?: string;
    }[];
    return sessions.find((session) => session.key === key)?.status === "idle";
  };
  const commandOf = (name: string): string => `touch ${real.home}/${name}-${MARK}`;
  const ranIn = (name: string): boolean => existsSync(join(real.home, `${name}-${MARK}`));
  const asked = (): number => model.read().length;
  const callIt = (name: string, description = `touch ${name}`): void =>
    model.callNext({ name: "Bash", input: { command: commandOf(name), description } });
  const blockIn = async (key: string, name: string): Promise<void> => {
    callIt(name);
    await say(key, `run ${name}`);
    await until(async () => !!(await rowOf(name)), 30_000);
    await until(() => isIdle(key), 30_000);
  };

  const pick = `[...document.querySelectorAll(".rules-row")]`;
  const openBlocked = async (): Promise<void> => {
    if (await own.run<boolean>(`!!document.querySelector('[aria-label="Rules"]')`)) return;
    await own.run(`document.querySelector('[data-tip="Permission mode for this session"]').click()`);
    await until(() => own.run<boolean>(`${pick}.length === 2`));
    await own.run(`${pick}[0].click()`);
    await until(() => own.run<boolean>(`!!document.querySelector('[aria-label="Rules"]')`));
  };
  const panel = (): Promise<string> =>
    own.run<string>(`document.querySelector('[aria-label="Rules"]')?.textContent ?? ""`);
  const rowEl = (name: string): string =>
    `[...document.querySelectorAll('[aria-label="Rules"] .rows .row')].find((one) => one.textContent.includes(${js(`/${name}-${MARK}`)}))`;
  const press = (name: string, label: string): Promise<void> =>
    own.run(
      `[...(${rowEl(name)}?.querySelectorAll("button") ?? [])].find((one) => (one.getAttribute("aria-label") ?? one.textContent).trim() === ${js(label)})?.click()`,
    );
  const rowText = (name: string): Promise<string> => own.run<string>(`${rowEl(name)}?.textContent ?? ""`);
  const hasButton = (name: string, label: string): Promise<boolean> =>
    own.run<boolean>(
      `[...(${rowEl(name)}?.querySelectorAll("button") ?? [])].some((one) => (one.getAttribute("aria-label") ?? one.textContent).trim() === ${js(label)})`,
    );

  console.log("--- a block lands in the list");
  await blockIn(one.key, "first");
  const first = await rowOf("first");
  check(
    "the block is a row",
    !!first && first.what === "touch first" && first.command === commandOf("first"),
    JSON.stringify(first),
  );
  check("with the reason as the terminal writes it", first?.reason === "[Data Exfiltration]", first?.reason);
  check("and the command did not run", !ranIn("first"));
  await own.run(`document.querySelector('[data-tip="Permission mode for this session"]').click()`);
  await until(() => own.run<boolean>(`${pick}.length === 2`));
  check(
    "the Mode pick has a row above Rules with the count",
    await until(() =>
      own.run<boolean>(
        `${pick}[0].textContent.includes("Recently blocked") && ${pick}[0].textContent.includes("1") && ${pick}[1].textContent.includes("Rules")`,
      ),
    ),
  );
  await own.run(`${pick}[0].click()`);
  await until(() => own.run<boolean>(`!!document.querySelector('[aria-label="Rules"]')`));
  const shown = await panel();
  check(
    "the panel opens on its tab",
    shown.includes("Permissions") && shown.includes("every session") && !shown.includes("every session here"),
  );
  check(
    "and says approving adds no rule",
    shown.includes("What auto mode recently blocked, in every session. Approving adds no rule."),
  );
  check(
    "Would this run? and the field leave",
    !shown.includes("Would this run?") &&
      !(await own.run<boolean>(`!!document.querySelector('[aria-label="New rule"]')`)),
  );
  check(
    "the row has what, the command and the reason",
    shown.includes("touch first") &&
      shown.includes(commandOf("first")) &&
      shown.includes("Auto mode: [Data Exfiltration]"),
  );
  check(
    "the command's tip reads all of it",
    (await own.run<string>(`${rowEl("first")}?.querySelector(".command")?.dataset.tip`)) === commandOf("first"),
  );

  check(
    "the row offers Approve alone",
    await own.run<boolean>(
      `(() => { const names = [...${rowEl("first")}.querySelectorAll("button")].map((one) => (one.getAttribute("aria-label") ?? one.textContent).trim()); return names.includes("Approve") && !names.includes("Retry now"); })()`,
    ),
  );
  check(
    "whose tip says when it retries",
    (await own.run<string>(
      `[...${rowEl("first")}.querySelectorAll("button")].find((one) => one.textContent.trim() === "Approve").dataset.tip`,
    )) === "Retries it now, or when its turn ends, and auto mode checks it again",
  );

  console.log("--- Approve");
  const beforeApprove = asked();
  const classifiedBeforeApprove = model.classified().length;
  callIt("first", "touch first again");
  await press("first", "Approve");
  check("it starts a turn", await until(async () => asked() > beforeApprove, 20_000), String(asked() - beforeApprove));
  check(
    "it adds no rule",
    permissionsNow() === permissionsAtStart && !existsSync(join(real.cwd, ".claude", "settings.local.json")),
    permissionsNow(),
  );
  check(
    "the transcript holds the terminal's words",
    await until(async () =>
      one
        .transcript()
        .includes(
          `Permission granted for this exact command only, as one whole string: \\"${commandOf("first")}\\". This does not approve`,
        ),
    ),
  );
  const noted = await (await fetch(`${real.loopback}/api/sessions/${one.key}/conversation`)).text();
  check("the chat reads them as the terminal's line", noted.includes(`Told Claude it may retry ${commandOf("first")}`));
  check(
    "and never as the user's words",
    !(await own.run<boolean>(
      `[...document.querySelectorAll(".bubble")].some((bubble) => bubble.textContent.includes("Permission granted"))`,
    )),
  );

  console.log("--- auto mode refuses it again");
  check(
    "the row says it was refused again",
    await until(async () => (await rowOf("first"))?.state === "refused", 30_000),
    (await rowOf("first"))?.state,
  );
  check(
    "the classifier read the approval",
    model
      .classified()
      .slice(classifiedBeforeApprove)
      .some(({ seen }) => seen.includes("Permission granted for this exact command only")),
  );
  await until(() => isIdle(one.key), 30_000);
  check(
    "and the row stays and says so",
    await until(async () => (await rowText("first")).includes("Auto mode refused it again, so it stays here.")),
    await rowText("first"),
  );

  console.log("--- Approve again once auto mode allows it");
  honors = true;
  const beforeRetry = asked();
  callIt("first", "touch first once more");
  await press("first", "Approve");
  check("it starts a turn", await until(async () => asked() > beforeRetry, 20_000));
  check("the command runs once auto mode allows it", await until(async () => ranIn("first"), 30_000));
  check("and its row leaves", await until(async () => !(await rowOf("first")), 15_000));
  honors = false;
  await until(() => isIdle(one.key), 30_000);
  check(
    "the tab says nothing is blocked",
    await until(async () => (await panel()).includes("Auto mode blocked nothing lately.")),
    (await panel()).slice(0, 200),
  );

  console.log("--- a retry the model lets go");
  await blockIn(one.key, "letgo");
  const beforeLetGo = asked();
  await press("letgo", "Approve");
  check("it starts a turn", await until(async () => asked() > beforeLetGo, 20_000));
  check(
    "it stops reading as retrying when the turn ends",
    await until(async () => (await rowOf("letgo"))?.state === "letgo", 30_000),
    (await rowOf("letgo"))?.state,
  );
  await until(() => isIdle(one.key), 30_000);
  check(
    "and says the model did not retry it",
    await until(async () => (await rowText("letgo")).includes("The model didn't retry it, so it stays here.")),
    await rowText("letgo"),
  );
  check("with Approve back", await until(() => hasButton("letgo", "Approve")));
  await press("letgo", "Dismiss");
  check("the X takes a row away", await until(async () => !(await rowOf("letgo"))));

  console.log("--- a conversation that is working");
  await blockIn(one.key, "busy");
  const release = model.hold();
  await say(one.key, "keep going");
  await until(async () => model.held() > 0, 20_000);
  const beforeBusy = asked();
  await press("busy", "Approve");
  check(
    "the row waits for the turn",
    await until(async () => (await rowOf("busy"))?.state === "approved", 15_000),
    (await rowOf("busy"))?.state,
  );
  check(
    "and says when it retries",
    (await rowText("busy")).includes("It retries when this turn ends, and auto mode checks it again."),
    await rowText("busy"),
  );
  check("with no Approve to press twice", !(await hasButton("busy", "Approve")));
  await sleep(1500);
  check("nothing starts while that turn runs", asked() === beforeBusy, String(asked() - beforeBusy));
  release();
  check("when it ends a turn starts to retry", await until(async () => asked() > beforeBusy, 30_000));
  check(
    "and the transcript holds the words",
    await until(async () => one.transcript().includes(`as one whole string: \\"${commandOf("busy")}`)),
  );
  check(
    "the row is let go once that turn ends",
    await until(async () => (await rowOf("busy"))?.state === "letgo", 30_000),
    (await rowOf("busy"))?.state,
  );
  await until(() => isIdle(one.key), 30_000);
  await press("busy", "Dismiss");
  await until(async () => !(await rowOf("busy")));

  console.log("--- every session");
  await blockIn(other.key, "elsewhere");
  check(
    "a block in another conversation shows here",
    await until(async () => (await rowText("elsewhere")).includes("touch elsewhere")),
  );
  await press("elsewhere", "Approve");
  check(
    "and Approve reaches that conversation",
    await until(async () => other.transcript().includes(`as one whole string: \\"${commandOf("elsewhere")}`)),
  );
  check("and not this one", !one.transcript().includes(`as one whole string: \\"${commandOf("elsewhere")}`));
  await until(() => isIdle(other.key), 30_000);
  await press("elsewhere", "Dismiss");
  await until(async () => !(await rowOf("elsewhere")));

  console.log("--- only the page");
  await blockIn(other.key, "gate");
  const gate = (await rowOf("gate"))?.id ?? "";
  for (const verb of ["approve", "dismiss"]) {
    const refused = await fetch(`${real.loopback}/api/blocked/${gate}/${verb}`, { method: "POST" });
    check(`${verb} refuses no Origin`, refused.status === 403, String(refused.status));
    const foreign = await fetch(`${real.loopback}/api/blocked/${gate}/${verb}`, {
      method: "POST",
      headers: { origin: "https://example.com" },
    });
    check(`${verb} refuses another Origin`, foreign.status === 403, String(foreign.status));
  }
  check("so the row stands as it was", (await rowOf("gate"))?.state === "blocked");

  console.log("--- the list outlasts a restart");
  await real.down();
  await real.up();
  check("the row is still there", !!(await rowOf("gate")));
  await own.run("location.reload()");
  await until(() => own.run<boolean>(`document.readyState === "complete"`));
  await sleep(1500);
  await openBlocked();
  check("and the page draws it", await until(async () => (await rowText("gate")).includes("touch gate"), 20_000));

  console.log("--- a conversation that is offline");
  await fromPage(`/api/sessions/${other.key}/kill`);
  const isGoneOffline = await until(async () => !(await isIdle(other.key)), 15_000);
  check("the conversation stopped", isGoneOffline);
  await sleep(1000);
  const beforeGate = asked();
  await press("gate", "Approve");
  check("Approve resumes it and starts a turn", await until(async () => asked() > beforeGate, 60_000));
  check(
    "and the words land there",
    await until(async () => other.transcript().includes(`as one whole string: \\"${commandOf("gate")}`), 30_000),
  );
  check(
    "the row is let go once that turn ends",
    await until(async () => (await rowOf("gate"))?.state === "letgo", 30_000),
    (await rowOf("gate"))?.state,
  );
  await until(() => isIdle(other.key), 30_000);
  await press("gate", "Dismiss");
  await until(async () => !(await rowOf("gate")));
  await blockIn(other.key, "offline");
  await fromPage(`/api/sessions/${other.key}/kill`);
  await until(async () => !(await isIdle(other.key)), 15_000);
  await sleep(1000);
  honors = true;
  const beforeOffline = asked();
  callIt("offline", "touch offline again");
  await press("offline", "Approve");
  check("Approve resumes it and starts a turn", await until(async () => asked() > beforeOffline, 60_000));
  check("and the command runs", await until(async () => ranIn("offline"), 30_000));
  honors = false;
  await until(() => isIdle(other.key), 30_000);

  console.log("--- a conversation that was removed");
  await blockIn(other.key, "removed");
  await fromPage(`/api/sessions/${other.key}/kill`);
  await until(async () => !(await isIdle(other.key)), 15_000);
  await sleep(1000);
  const projects = join(real.config, "projects");
  for (const slug of readdirSync(projects)) {
    for (const file of readdirSync(join(projects, slug)).filter((name) => name.startsWith(other.key))) {
      rmSync(join(projects, slug, file), { recursive: true, force: true });
    }
  }
  check("the row says nothing can retry it", await until(async () => !!(await rowOf("removed"))?.isGone, 30_000));
  await blocked_reload();
  check(
    "in its words",
    await until(async () =>
      (await rowText("removed")).includes("Its conversation was removed, so nothing can retry it."),
    ),
    await rowText("removed"),
  );
  check("with no Approve", !(await hasButton("removed", "Approve")));

  console.log("--- /permissions");
  await own.run(`document.querySelector('[aria-label="Rules"] .tab')?.click()`);
  await own.run(`document.body.click()`);
  const prompt = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((store) => "focusAsked" in store)`;
  await own.run(`${prompt}.text = "/permissions"`);
  await own.run(`${prompt}.send()`);
  check(
    "it opens on this tab when it holds anything",
    await until(
      async () => (await panel()).includes("every session") && !(await panel()).includes("every session here"),
    ),
  );

  async function blocked_reload(): Promise<void> {
    await own.run("location.reload()");
    await until(() => own.run<boolean>(`document.readyState === "complete"`));
    await sleep(1500);
    await openBlocked();
  }

  console.log("--- a block as a card");
  await own.go(`/c/${one.key}`);
  await sleep(1000);
  const raised = await BgSession.start(real, "[Cela] IC conv blocked cards");
  const cardEl = `document.querySelector('[data-kind="blocked"]')`;
  const cardText = (): Promise<string> => own.run<string>(`${cardEl}?.textContent ?? ""`);
  // A card's buttons sleep for 400 ms after it moves, so a press aimed at the card under it can't land.
  const pressCard = async (label: string): Promise<boolean> => {
    await sleep(600);
    return own.run<boolean>(
      `(() => { const button = [...(${cardEl}?.querySelectorAll("button") ?? [])].find((one) => one.textContent.trim() === ${js(label)}); button?.click(); return !!button; })()`,
    );
  };
  await blockIn(raised.key, "cardone");
  check(
    "a block rises as a card on another conversation's page",
    await until(async () => (await cardText()).includes(commandOf("cardone"))),
    await cardText(),
  );
  const firstCard = await cardText();
  check(
    "with the tool, the reason, and no rule added",
    firstCard.includes("Bash") && firstCard.includes("Auto mode: [Data Exfiltration]. Approving adds no rule."),
    firstCard,
  );
  check(
    "and Approve alone, with no Retry now, Allow or No",
    firstCard.includes("Approve") && !firstCard.includes("Retry now") && !firstCard.includes("Allow once"),
    firstCard,
  );
  check(
    "whose tip says when it retries",
    await own.run<boolean>(
      `[...${cardEl}.querySelectorAll("button")].some((one) => one.dataset.tip === "Retries it now, or when its turn ends, and auto mode checks it again")`,
    ),
  );
  const holdCard = model.hold();
  const beforeCard = asked();
  await pressCard("Approve");
  check("Approve on the card starts a turn", await until(async () => asked() > beforeCard, 20_000));
  check(
    "and the card stays and says a turn started",
    await until(async () =>
      (await cardText()).includes("A turn started there, and auto mode checks it again."),
    ),
    await cardText(),
  );
  check(
    "with no button left",
    !(await own.run<boolean>(`[...${cardEl}.querySelectorAll("button")].some((one) => one.textContent.trim() === "Approve")`)),
  );
  holdCard();
  check(
    "once that turn ends it says the model did not retry it",
    await until(async () =>
      (await cardText()).includes("The model didn't retry it, so it stays in Recently blocked."),
    ),
    await cardText(),
  );
  await until(() => isIdle(raised.key), 30_000);
  await own.run(`${cardEl}.querySelector('[aria-label="Dismiss"]').click()`);
  await until(async () => !(await cardText()).includes(commandOf("cardone")));

  const working = await BgSession.start(real, "[Cela] IC conv blocked working");
  await blockIn(working.key, "cardwait");
  await until(async () => (await cardText()).includes(commandOf("cardwait")));
  const holdWait = model.hold();
  await say(working.key, "keep going");
  await until(async () => model.held() > 0, 20_000);
  const beforeWait = asked();
  await pressCard("Approve");
  check(
    "a press while it works says it retries when the turn ends",
    await until(async () =>
      (await cardText()).includes("Approved. It retries when this turn ends, and auto mode checks it again."),
    ),
    await cardText(),
  );
  holdWait();
  check("and a turn starts when that one ends", await until(async () => asked() > beforeWait, 30_000));
  await until(() => isIdle(working.key), 30_000);
  await own.run(`${cardEl}.querySelector('[aria-label="Dismiss"]').click()`);
  await until(async () => !(await cardText()).includes(commandOf("cardwait")));

  await blockIn(raised.key, "cardtwo");
  check(
    "a second block rises as a card",
    await until(async () => (await cardText()).includes(commandOf("cardtwo"))),
    await cardText(),
  );
  const closeTip = await own.run<string>(`${cardEl}?.querySelector('[aria-label="Dismiss"]')?.dataset.tip ?? ""`);
  check("its X says where it stays", closeTip === "Hide · it stays in Recently blocked", closeTip);
  await own.run(`${cardEl}.querySelector('[aria-label="Dismiss"]').click()`);
  check("its X hides the card", await until(async () => !(await cardText()).includes(commandOf("cardtwo"))));
  check(
    "and leaves the row in Recently blocked",
    (await rowOf("cardtwo"))?.state === "blocked",
    JSON.stringify(await rowOf("cardtwo")),
  );

  const retried = await BgSession.start(real, "[Cela] IC conv blocked retry");
  await own.go(`/c/${retried.key}`);
  await sleep(1000);
  await blockIn(retried.key, "cardthree");
  check(
    "it rises in its own conversation too, because the chat draws no block",
    await until(async () => (await cardText()).includes(commandOf("cardthree"))),
    await cardText(),
  );
  honors = true;
  callIt("cardthree", "touch cardthree again");
  await pressCard("Approve");
  check(
    "Approve on a card in its own conversation runs the command",
    await until(() => Promise.resolve(ranIn("cardthree")), 30_000),
    JSON.stringify(await rowOf("cardthree")),
  );
  honors = false;
  await own.go(`/c/${one.key}`);
  await sleep(1000);

  console.log("--- auto mode's fallback");
  const fallsBack = await BgSession.start(real, "[Cela] IC conv blocked fallback");
  await blockIn(fallsBack.key, "fallone");
  await blockIn(fallsBack.key, "falltwo");
  callIt("fallthree");
  await say(fallsBack.key, "run fallthree");
  const permissionEl = `document.querySelector('[data-kind="permission"]')`;
  const fallText = (): Promise<string> => own.run<string>(`${permissionEl}?.textContent ?? ""`);
  check(
    "the third block in a row asks on a card",
    await until(async () => (await fallText()).includes(commandOf("fallthree")), 30_000),
    await fallText(),
  );
  check(
    "which says so, with the count",
    (await fallText()).includes(
      "Auto mode blocked 3 in a row, so now it asks you. Allow once runs this with no classifier.",
    ),
    await fallText(),
  );
  check(
    "no button leads",
    await own.run<boolean>(
      `![...${permissionEl}.querySelectorAll("button")].some((one) => one.dataset.variant === "primary")`,
    ),
  );
  check(
    "and Allow once says it runs with no classifier",
    await own.run<boolean>(
      `[...${permissionEl}.querySelectorAll("button")].some((one) => one.textContent.trim() === "Allow once" && one.dataset.tip === "Runs it now, with no classifier")`,
    ),
  );
  const classifiedBefore = model.classified().length;
  await sleep(600);
  await own.run(
    `[...${permissionEl}.querySelectorAll("button")].find((one) => one.textContent.trim() === "Allow once").click()`,
  );
  check(
    "Allow once runs it with the classifier asked nothing more",
    (await until(() => Promise.resolve(ranIn("fallthree")), 30_000)) && model.classified().length === classifiedBefore,
    String(model.classified().length - classifiedBefore),
  );
} finally {
  cdp.close();
  chrome.stop();
  await real.close();
  model.close();
}
Report.finish();

import { setTimeout as sleep } from "node:timers/promises";
import type { StoppedRow } from "../../../shared/types/stopped.ts";
import { BgSession } from "../support/claude/session.ts";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { openPage, Report, until } from "../support/browser/page.ts";
import { StubModel } from "../support/claude/stub-model.ts";

const { check } = Report;
const FAST_RETRIES = { CLAUDE_CODE_MAX_RETRIES: "1" };
const STOP_MS = 150_000;

const model = await StubModel.start();
const real = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const one = await BgSession.start(real, "[Cela] IC conv stopped one", FAST_RETRIES);
  const other = await BgSession.start(real, "[Cela] IC conv stopped two", FAST_RETRIES);
  const own = await openPage(cdp);
  await own.openDocked(real.url, `/c/${one.key}`);
  await until(() => own.run<boolean>(`document.readyState === "complete"`));
  await sleep(1500);

  const js = (value: unknown): string => JSON.stringify(value);
  const rows = async (): Promise<StoppedRow[]> =>
    (await fetch(`${real.loopback}/api/stopped`)).json() as Promise<StoppedRow[]>;
  const isListed = async (...keys: string[]): Promise<boolean> => {
    const listed = (await rows()).map((row) => row.key);
    return keys.every((key) => listed.includes(key));
  };
  const card = `document.querySelector('[data-region="notice-card"][data-kind="stopped"]')`;
  const buttonOf = (label: string): string =>
    `[...(${card}?.querySelectorAll("button") ?? [])].find((one) => one.textContent.trim() === ${js(label)})`;
  const chat = `[...document.querySelectorAll('[data-region="stopped"]')].at(-1)`;

  console.log("--- two conversations stop on a dropped connection");
  model.fail("reset");
  await one.say("do the first step");
  await other.say("do the second step");
  check(
    "both are listed once Claude Code writes its error row",
    await until(() => isListed(one.key, other.key), STOP_MS),
  );
  const listed = await rows();
  check(
    "each row carries Claude Code's own words",
    listed.length === 2 && listed.every((row) => row.words.startsWith("API Error")),
    JSON.stringify(listed.map((row) => row.words.slice(0, 40))),
  );
  check(
    "a plain POST with no page origin is refused",
    (
      await fetch(`${real.loopback}/api/stopped/continue`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keys: [one.key] }),
      })
    ).status === 403,
  );

  console.log("--- the chat, the card and the bell");
  check(
    "the open chat's last row has Continue",
    await until(() => own.run<boolean>(`!!${chat}?.querySelector("button")`)),
  );
  check("it is on a warning tint", await own.run<boolean>(`${chat}?.dataset.warning === "true"`));
  check(
    "the stack has one card for both, with Continue all 2",
    await until(() => own.run<boolean>(`!!${buttonOf("Continue all 2")}`)),
  );
  check(
    "a row for each conversation",
    (await own.run<number>(`${card}?.querySelectorAll('[aria-label="Stopped conversations"] li').length ?? 0`)) === 2,
  );
  await own.run(`document.querySelector('[data-region="org-notices"]').click()`);
  check(
    "the bell has one entry above the rest with Continue all 2",
    await until(() =>
      own.run<boolean>(
        `[...document.querySelectorAll('.row.stopped button')].some((one) => one.textContent.trim() === "Continue all 2")`,
      ),
    ),
  );
  check(
    "and counts it as one line",
    (await own.run<string>(`document.querySelector('[data-region="org-notices"]').getAttribute("aria-label")`)) ===
      "1 waiting on you",
  );
  await own.run(`document.body.click()`);

  console.log("--- Continue all sends the word to both");
  model.fail(undefined);
  await sleep(800);
  await own.run(`${buttonOf("Continue all 2")}.click()`);
  check(
    "the card says it sent two of two",
    await until(() => own.run<boolean>(`${card}?.textContent.includes("Sent continue to 2 of 2") ?? false`), 30_000),
    await own.run<string>(`${card}?.textContent ?? ""`),
  );
  check(
    "both conversations were sent continue as a typed word",
    await until(async () => /"continue"/.test(one.transcript()) && /"continue"/.test(other.transcript()), 30_000),
  );
  check("both leave the list once they answer", await until(async () => !(await rows()).length, 60_000));
  check("and the card goes", await until(() => own.run<boolean>(`!${card}`), 20_000));

  console.log("--- a press checks each one again");
  model.fail("reset");
  await one.say("the next step");
  await other.say("the next step here");
  check("both stop again", await until(() => isListed(one.key, other.key), STOP_MS));
  model.fail(undefined);
  const release = model.hold();
  await other.say("it is working again");
  check("the second one is working", await until(async () => (await other.status()) === "busy", 30_000));
  const results = await own.run<{ key: string; isSent: boolean; why?: string }[]>(
    `fetch("/api/stopped/continue", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ keys: [${js(one.key)}, ${js(other.key)}] }) }).then((r) => r.json())`,
  );
  check(
    "the press sends the first and says the second is working again",
    results.find((row) => row.key === one.key)?.isSent === true &&
      results.find((row) => row.key === other.key)?.why === "working",
    JSON.stringify(results),
  );
  release();

  console.log("--- a cause that Continue cannot help");
  const third = await BgSession.start(real, "[Cela] IC conv stopped three", FAST_RETRIES);
  model.fail("rate-limit");
  await third.say("a third step");
  check(
    "the chat shows it gray, with a line on what helps and no Continue",
    await (async () => {
      await own.go(`/c/${third.key}`);
      return until(
        () =>
          own.run<boolean>(
            `!!${chat} && ${chat}.dataset.warning === "false" && ${chat}.textContent.includes("Continue can't help until it resets") && !${chat}.querySelector("button")`,
          ),
        STOP_MS,
      );
    })(),
    `${await own.run<string>(`${chat}?.outerHTML.slice(0, 500) ?? "no stopped row"`)} | ${third
      .transcript()
      .split("\n")
      .filter((line) => line.includes("isApiErrorMessage"))
      .map((line) => line.slice(0, 260))
      .join(" || ")}`,
  );
  check("it is not listed", !(await isListed(third.key)));
  check(
    "and there is no card",
    await until(() => own.run<boolean>(`!${card}`), 20_000),
    await own.run<string>(`${card}?.textContent ?? ""`),
  );
} finally {
  cdp.close();
  chrome.stop();
  await real.close();
  model.close();
}
Report.finish();

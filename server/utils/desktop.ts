import { execFile } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { isIPv6 } from "node:net";
import { promisify } from "node:util";
import { createError, type H3Event } from "h3";
import { Desktop } from "../../lib/desktop.ts";
import { isLiveRoot } from "../../lib/sidecar/paths.ts";

export type DesktopProof = "proven" | "stale" | "none";

const run = promisify(execFile);
// Apple's tools on the sealed system volume, so no PATH an agent controls picks what vouches for the app.
const TOOLS = { codesign: "/usr/bin/codesign", lsof: "/usr/sbin/lsof", ps: "/bin/ps" };
const TOOL_MS = 10_000;

let token: string | undefined;

const refuse = (why: string): never => {
  console.error(`[desktop] a hello was refused, because ${why}`);
  throw createError({ statusCode: 403, statusMessage: `Only Sidecar's signed app can say hello, and ${why}` });
};

// lsof matches either end of a connection, so the server's own end is dropped and the client's must be one process.
const peerOf = async (event: H3Event): Promise<number | undefined> => {
  const { remoteAddress, remotePort } = event.node.req.socket;
  if (!remoteAddress || !remotePort) return undefined;
  const at = isIPv6(remoteAddress) ? `[${remoteAddress}]` : remoteAddress;
  const args = ["-nP", "-t", `-iTCP@${at}:${remotePort}`, "-sTCP:ESTABLISHED"];
  const { stdout } = await run(TOOLS.lsof, args, { encoding: "utf8", timeout: TOOL_MS }).catch(() => ({ stdout: "" }));
  const pids = stdout
    .split("\n")
    .filter(Boolean)
    .map(Number)
    .filter((pid) => pid !== process.pid);
  return pids.length === 1 ? pids[0] : undefined;
};

// An ad hoc signature has no Apple anchor, so it fails here as another team's does.
const isApp = async (pid: number): Promise<boolean> => {
  const failed = await run(TOOLS.codesign, ["-v", "-R", Desktop.signature.requirement, String(pid)], {
    timeout: TOOL_MS,
  }).catch(() => true);
  return failed !== true;
};

// codesign -dv answers on stderr, where the code directory line names its flags.
const isHardened = async (pid: number): Promise<boolean> => {
  const { stderr } = await run(TOOLS.codesign, ["-dv", String(pid)], { encoding: "utf8", timeout: TOOL_MS }).catch(
    () => ({ stderr: "" }),
  );
  return !!/\bflags=0x[0-9a-f]+\(([^)]*)\)/.exec(stderr)?.[1]?.split(",").includes("runtime");
};

// A test copy's window is unsigned, so there it is the process pnpm try started beside the server, never one whose parent is launchd.
const isTried = async (pid: number): Promise<boolean> => {
  if (isLiveRoot() || process.ppid <= 1) return false;
  const { stdout } = await run(TOOLS.ps, ["-o", "ppid=", "-p", String(pid)], {
    encoding: "utf8",
    timeout: TOOL_MS,
  }).catch(() => ({ stdout: "" }));
  return Number(stdout) === process.ppid;
};

const flawOf = async (pid: number): Promise<string | undefined> => {
  if (await isTried(pid)) return undefined;
  if (!(await isApp(pid))) return `process ${pid} is not ${Desktop.bundleId} signed by team ${Desktop.signature.team}`;
  return (await isHardened(pid)) ? undefined : `process ${pid} runs without the hardened runtime`;
};

// A build from before the app's fuses went off carries the same signature and runs any script, and only the hardened runtime tells it apart.
const hello = async (event: H3Event): Promise<string> => {
  const pid = await peerOf(event);
  if (!pid) return refuse("no single process holds the other end of its connection");
  const flaw = await flawOf(pid);
  if (flaw) return refuse(flaw);
  token ??= randomBytes(32).toString("base64url");
  console.info(`[desktop] the app at process ${pid} said hello and holds the page's token`);
  return token;
};

const proofOf = (given?: string): DesktopProof => {
  if (!given) return "none";
  const held = Buffer.from(token ?? "");
  const sent = Buffer.from(given);
  return !!token && held.length === sent.length && timingSafeEqual(held, sent) ? "proven" : "stale";
};

export const DesktopToken = { hello, proofOf };

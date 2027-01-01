import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIPv6 } from "node:net";
import { createError, type H3Event } from "h3";
import { Desktop } from "../../lib/desktop.ts";
import { Env } from "../../lib/env.ts";
import { isLiveRoot } from "../../lib/sidecar/paths.ts";
import { Command } from "../../lib/command.ts";
import { Processes } from "../../lib/processes.ts";

export type DesktopProof = "proven" | "stale" | "none";

interface PeerEndpoint {
  remoteAddress: string;
  remotePort: number;
}

// Apple's tools on the sealed system volume, so no PATH an agent controls picks what vouches for the app.
const TOOLS = { codesign: "/usr/bin/codesign", lsof: "/usr/sbin/lsof" };
const TOOL_MS = 10_000;

let token: string | undefined;

const refuse = (why: string): never => {
  console.error(`[desktop] a hello was refused, because ${why}`);
  throw createError({ statusCode: 403, statusMessage: `Only Sidecar's signed app can say hello, and ${why}` });
};

// In nuxt dev, Nitro runs behind a Unix-socket proxy, so the outer dev server signs the real TCP peer with a per-boot secret.
const devPeerOf = (event: H3Event): PeerEndpoint | undefined => {
  const secret = import.meta.dev ? Env.server.devPeerSecret : undefined;
  const header = secret ? event.node.req.headers[Desktop.hello.devPeer] : undefined;
  if (!secret || typeof header !== "string") return undefined;
  const parts = header.split("|");
  const [remoteAddress, portText, sent] = parts;
  const remotePort = Number(portText);
  if (parts.length !== 3 || !remoteAddress || !sent || !Number.isInteger(remotePort) || remotePort <= 0)
    return undefined;
  const expected = Buffer.from(
    createHmac("sha256", secret).update(`${remoteAddress}|${remotePort}`).digest("base64url"),
  );
  const given = Buffer.from(sent);
  return expected.length === given.length && timingSafeEqual(expected, given)
    ? { remoteAddress, remotePort }
    : undefined;
};

// lsof matches either end of a connection, so the server's own end is dropped and the client's must be one process.
const peerOf = async (event: H3Event): Promise<number | undefined> => {
  const { remoteAddress, remotePort } = event.node.req.socket;
  const endpoint = remoteAddress && remotePort ? { remoteAddress, remotePort } : devPeerOf(event);
  if (!endpoint) return undefined;
  const at = isIPv6(endpoint.remoteAddress) ? `[${endpoint.remoteAddress}]` : endpoint.remoteAddress;
  const argv = [TOOLS.lsof, "-nP", "-t", `-iTCP@${at}:${endpoint.remotePort}`, "-sTCP:ESTABLISHED"];
  const pids = (await Command.ask(argv, { timeoutMs: TOOL_MS }))
    .split("\n")
    .filter(Boolean)
    .map(Number)
    .filter((pid) => pid !== process.pid);
  return pids.length === 1 ? pids[0] : undefined;
};

// An ad hoc signature has no Apple anchor, so it fails here as another team's does.
const isApp = async (pid: number): Promise<boolean> => {
  const failed = await Command.run([TOOLS.codesign, "-v", "-R", `=${Desktop.signature.requirement}`, String(pid)], {
    timeoutMs: TOOL_MS,
  }).catch(() => true);
  return failed !== true;
};

// codesign -dv answers on stderr, where the code directory line names its flags.
const isHardened = async (pid: number): Promise<boolean> => {
  const { stderr } = await Command.run([TOOLS.codesign, "-dv", String(pid)], { timeoutMs: TOOL_MS }).catch(() => ({
    stderr: "",
  }));
  return !!/\bflags=0x[0-9a-f]+\(([^)]*)\)/.exec(stderr)?.[1]?.split(",").includes("runtime");
};

// A test copy's window is unsigned, so there it is the process pnpm try started beside the server, never one whose parent is launchd.
const isTried = async (pid: number): Promise<boolean> => {
  if (isLiveRoot() || process.ppid <= 1) return false;
  return (await Processes.parentOf(pid)) === process.ppid;
};

const flawOf = async (pid: number): Promise<string | undefined> => {
  if (await isTried(pid)) return undefined;
  if (!(await isApp(pid)))
    return `process ${pid} is not ${Desktop.bundleId} signed by ${Desktop.signature.teams.join(" or ")}`;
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

const attending = new Map<H3Event, number>();

/** Knows the app's process for as long as the connection it hears notices on is open, also after this server restarted. */
const attend = async (event: H3Event): Promise<void> => {
  const pid = await peerOf(event);
  if (pid) attending.set(event, pid);
};

const leave = (event: H3Event): void => void attending.delete(event);

const pids = (): number[] => [...attending.values()];

export const DesktopApp = { attend, leave, pids };

export const DesktopToken = { hello, proofOf };

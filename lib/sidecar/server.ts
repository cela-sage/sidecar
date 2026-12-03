import { spawnSync } from "node:child_process";
import z from "zod";

const url = (process.env.SIDECAR_URL ?? "http://sidecar.localhost:4747").replace(/\/$/, "");

// A name under .localhost resolves only through the system resolver, which a shell that outlived its login cannot reach, and it always means this machine.
const loopbackOf = (address: string): string => {
  const parsed = new URL(address);
  if (parsed.hostname.endsWith(".localhost")) parsed.hostname = "localhost";
  return parsed.origin;
};

const loopback = loopbackOf(url);
const port = new URL(url).port || "80";
const Manifest = z.object({ name: z.string().optional() }).catch({});

// The manifest's name is what tells the sidecar apart from anything else that took the port.
const isUp = async (): Promise<boolean> => {
  const reply = await fetch(`${loopback}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(
    () => undefined,
  );
  if (!reply?.ok) return false;
  return Manifest.parse(await reply.json().catch(() => undefined)).name === "Sidecar";
};

const listeners = (): number[] => {
  const { stdout } = spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" });
  return stdout.split("\n").filter(Boolean).map(Number);
};

export const SidecarServer = { isUp, listeners, loopback, port, url };

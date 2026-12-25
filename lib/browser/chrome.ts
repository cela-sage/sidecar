import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Env } from "../env.ts";

const CANDIDATES: string[] = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

// An override that silently falls back to a different browser is worse than an error.
const findChrome = (): string | undefined => {
  const fromEnv = Env.machine.chrome;
  if (fromEnv) {
    if (!existsSync(fromEnv)) throw new Error(`CHROME_PATH points at ${fromEnv}, which does not exist.`);
    return fromEnv;
  }
  return CANDIDATES.find((path) => existsSync(path));
};

export interface ChromeHandle {
  wsUrl: string;
  stop: () => void;
}

export interface ChromeLaunchOptions {
  width: number;
  height: number;
  scale?: number;
  timeoutMs: number;
}

// SwiftShader composites on the CPU, which starves a framed page in its own process of frames, so it shoots blank.
export const launchChrome = ({ width, height, scale = 1, timeoutMs }: ChromeLaunchOptions): Promise<ChromeHandle> => {
  const binary = findChrome();
  if (!binary) {
    return Promise.reject(
      new Error("No Chrome, Chromium or Edge found. Set CHROME_PATH to a Chromium-family binary and re-run."),
    );
  }

  const profile = mkdtempSync(join(tmpdir(), "sidecar-check-"));
  const child: ChildProcess = spawn(
    binary,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      `--force-device-scale-factor=${scale}`,
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-gpu-compositing",
      "--hide-scrollbars",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "about:blank",
    ],
    { detached: true, stdio: ["ignore", "pipe", "pipe"] },
  );

  let isStopped = false;
  // Chrome's helpers outlive the browser, hold its output pipes and write in the profile as it is removed, so its whole group ends.
  const stop = (): void => {
    if (isStopped) return;
    isStopped = true;
    const hasEnded = !!child.signalCode || Number.isInteger(child.exitCode);
    if (child.pid && !hasEnded) process.kill(-child.pid, "SIGKILL");
    child.stdout?.destroy();
    child.stderr?.destroy();
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    process.off("exit", stop);
  };
  process.on("exit", stop);

  return new Promise<ChromeHandle>((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => {
      stop();
      reject(new Error(`Chrome did not report a debugging endpoint within ${timeoutMs}ms.\n${stderr}`));
    }, timeoutMs);

    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
      if (!match?.[1]) return;
      clearTimeout(timer);
      resolve({ wsUrl: match[1], stop });
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited with code ${String(code)} before listening.\n${stderr}`));
    });
  });
};

import { styleText } from "node:util";
import { clip } from "../shared/utils/text.ts";
import { When } from "../shared/utils/when.ts";

export interface LiveLines {
  says: () => string;
  below?: () => string[];
}

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const DRAWS_MS = 100;
const CTRL_C = "\u0003";

const fitted = (line: string): string => clip(line, (process.stdout.columns || 120) - 3);

// Drawn by hand, because clack's spinner puts the terminal in raw mode, where Ctrl+C ends a command with 0.
const during = async <T>({ says, below = () => [] }: LiveLines, work: () => Promise<T>): Promise<T> => {
  const { stdout } = process;
  if (!stdout.isTTY) return work();
  const started = Date.now();
  let frame = 0;
  let height = 0;
  const draw = (lines: string[]): void => {
    stdout.cork();
    if (height > 1) stdout.moveCursor(0, 1 - height);
    stdout.cursorTo(0);
    stdout.clearScreenDown();
    stdout.write(lines.join("\n"));
    stdout.uncork();
    height = lines.length;
  };
  const tick = (): void => {
    frame = (frame + 1) % FRAMES.length;
    const first = fitted(`${says()} · ${When.timer(Date.now() - started)}`);
    draw([
      `${styleText("magenta", FRAMES[frame] ?? "")} ${first}`,
      ...below().map((line) => `  ${styleText("dim", fitted(line))}`),
    ]);
  };
  tick();
  const ticking = setInterval(tick, DRAWS_MS);
  return work().finally(() => {
    clearInterval(ticking);
    draw([""]);
  });
};

// A key arrives alone only in raw mode, where Ctrl+C is a key too, so it is turned back into the signal.
const withKeys = async <T>(press: (key: string) => void, work: () => Promise<T>): Promise<T> => {
  const { stdin } = process;
  if (!stdin.isTTY) return work();
  const stop = (): void => {
    stdin.off("data", read);
    stdin.setRawMode(false);
    stdin.pause();
  };
  const read = (typed: Buffer): void => {
    const keys = typed.toString();
    if (!keys.includes(CTRL_C)) return press(keys.toLowerCase());
    stop();
    console.log();
    process.kill(process.pid, "SIGINT");
  };
  stdin.setRawMode(true);
  stdin.on("data", read);
  return work().finally(stop);
};

export const Live = { during, withKeys };

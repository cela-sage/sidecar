import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { styleText } from "node:util";

export interface Transfer {
  body: (file: string) => ReadableStream<Uint8Array>;
  done: () => void;
  failed: (reason: string) => void;
}

export interface TransferStart {
  name: string;
  size: number;
  to: string;
}

interface Sample {
  at: number;
  sent: number;
}

const MEGABYTE = 1_000_000;

const megabytes = new Intl.NumberFormat("en", { style: "unit", unit: "megabyte", maximumFractionDigits: 1 });
const speed = new Intl.NumberFormat("en", { style: "unit", unit: "megabyte-per-second", maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en", { style: "percent" });

const sizeOf = (bytes: number): string => megabytes.format(bytes / MEGABYTE);

const span = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${String(seconds % 60).padStart(2, "0")}s` : `${seconds}s`;
};

const FRAMES = ["◒", "◐", "◓", "◑"];
const WIDTH = 24;

const barOf = (share: number): string => {
  const filled = Math.floor(Math.min(1, share) * WIDTH);
  return `${styleText("magenta", "━".repeat(filled))}${styleText("dim", "━".repeat(WIDTH - filled))}`;
};

const fitted = (text: string, room: number): string => (text.length > room ? `${text.slice(0, room - 1)}…` : text);

// clack's own bar puts the terminal in raw mode, where Ctrl+C exits with 0, so a stopped release would read as done.
const start = ({ name, size, to }: TransferStart): Transfer => {
  const live = process.stdout.isTTY;
  const started = performance.now();
  const samples: Sample[] = [{ at: started, sent: 0 }];
  let sent = 0;
  let frame = 0;
  let said = `${name} · connecting to ${to}`;

  const elapsed = (): string => `[${span(performance.now() - started)}]`;

  const status = (): string => {
    const now = performance.now();
    samples.push({ at: now, sent });
    while (samples.length > 2 && now - (samples[0]?.at ?? now) > 5000) samples.shift();
    const oldest = samples[0] ?? { at: started, sent: 0 };
    const perMs = (sent - oldest.sent) / (now - oldest.at);
    const share = `${name} · ${percent.format(sent / size)} · ${sizeOf(sent)} of ${sizeOf(size)}`;
    if (sent >= size) return `${share} · all sent, waiting for ${to} to confirm`;
    if (now - started < 1000 || !perMs) return `${share} · measuring speed`;
    return `${share} · ${speed.format(perMs / 1000)} · ${span((size - sent) / perMs)} left`;
  };

  const draw = (): void => {
    frame = (frame + 1) % FRAMES.length;
    const time = elapsed();
    const room = (process.stdout.columns || 120) - WIDTH - time.length - 6;
    const spinning = styleText("magenta", FRAMES[frame] ?? "");
    process.stdout.cursorTo(0);
    process.stdout.write(`${spinning}  ${barOf(sent / size)} ${fitted(said, room)} ${styleText("dim", time)}`);
    process.stdout.clearLine(1);
  };

  const end = (symbol: string, text: string): void => {
    clearInterval(ticking);
    clearInterval(measuring);
    if (live) {
      process.stdout.cursorTo(0);
      process.stdout.clearLine(1);
    }
    process.stdout.write(`${symbol}  ${text} ${styleText("dim", elapsed())}\n`);
  };

  process.stdout.write(`${styleText("gray", "│")}\n`);
  if (!live) process.stdout.write(`${said}\n`);
  const ticking = live ? setInterval(draw, 120) : undefined;
  const measuring = live ? setInterval(() => (said = status()), 500) : undefined;

  return {
    body: (file) =>
      Readable.toWeb(createReadStream(file)).pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform: (chunk, stream) => {
            sent += chunk.byteLength;
            stream.enqueue(chunk);
          },
        }),
      ),
    done: () => {
      const average = speed.format(size / (performance.now() - started) / 1000);
      end(styleText("green", "◇"), `${name} · ${sizeOf(size)} to ${to} · ${average} on average`);
    },
    failed: (reason) => {
      end(styleText("red", "▲"), `${name} · failed at ${percent.format(sent / size)}: ${reason}`);
    },
  };
};

export const Transfer = { start };

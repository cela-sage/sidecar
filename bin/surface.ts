import { SidecarConfig } from "../lib/sidecar/config.ts";

export type Surface = "desktop" | "web";
type Option<T> = { value: T; label: string; hint: string };

// Cela's brand violet, from @cela/design via the cela pack in the create-artifact skill.
const CELA = { selection: "#6d28d9", onSelection: "#fafafa", hint: "#9b96ab" } as const;
const channels = (hex: string): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255};${(n >> 8) & 255};${n & 255}`;
};
const dim = (s: string): string => `\x1b[38;2;${channels(CELA.hint)}m${s}\x1b[39m`;
const selected = (s: string): string =>
  `\x1b[48;2;${channels(CELA.selection)}m\x1b[38;2;${channels(CELA.onSelection)}m${s}\x1b[0m`;

function promptSelect<T>(title: string, options: readonly Option<T>[]): Promise<T | undefined> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) return Promise.resolve(undefined);
  const width = Math.max(...options.map((o) => o.label.length));
  // Each row is clipped to the terminal width, because a wrapped row would spill past the fixed cursor-up redraw.
  const row = (o: Option<T>, here: boolean): string => {
    const prefix = ` ${here ? "›" : " "} ${o.label.padEnd(width)}  `;
    const hint = o.hint.slice(0, Math.max(0, (stdout.columns || 80) - 1 - prefix.length));
    return here ? selected(prefix + hint) : prefix + dim(hint);
  };
  const footer = dim("   ↑↓ move   enter pick   esc cancel");

  return new Promise((resolve) => {
    let cursor = 0;
    const draw = (first: boolean): void => {
      if (!first) stdout.write(`\x1b[${options.length + 1}A`);
      stdout.write(`\x1b[0J${options.map((o, i) => row(o, i === cursor)).join("\n")}\n${footer}\n`);
    };
    const finish = (value?: T): void => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\x1b[?7h\x1b[?25h");
      resolve(value);
    };
    const onData = (data: string): void => {
      if (data === "\x1b[A" || data === "k") cursor = (cursor + options.length - 1) % options.length;
      else if (data === "\x1b[B" || data === "j") cursor = (cursor + 1) % options.length;
      else if (data === "\r" || data === "\n") return finish(options[cursor]?.value);
      else if (data === "\x1b" || data === "q" || data === "\x03") return finish(undefined);
      else return;
      draw(false);
    };

    stdout.write(`${title}\n\x1b[?25l\x1b[?7l`);
    draw(true);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

const SURFACES: readonly Option<Surface>[] = [
  {
    value: "desktop",
    label: "Desktop app",
    hint: "real pages, signed in with your Chrome cookies, a separate Chromium (heavier)",
  },
  { value: "web", label: "Webapp", hint: "a tab in Chrome, light, Web artifacts through the proxy" },
];

function read(): Surface | undefined {
  const { surface } = SidecarConfig.read();
  return surface === "desktop" || surface === "web" ? surface : undefined;
}

function write(surface: Surface): void {
  SidecarConfig.write({ surface });
}

const choose = (): Promise<Surface | undefined> => promptSelect("How do you want to run the sidecar?", SURFACES);

export const Surface = { read, write, choose };

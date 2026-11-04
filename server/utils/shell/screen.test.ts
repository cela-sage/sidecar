import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ShellRow } from "../../../shared/utils/shell-row.ts";
import { readOut } from "../sessions/speaker.ts";
import { ShellScreen } from "./screen.ts";

describe("what freezes the text", () => {
  it("is what carries text, and never a reply, a mouse report or a key with none", () => {
    const empty = ["\x1b]11;rgb:1a1a/1a1a/1a1a\x1b\\", "\x1b[?1;2c", "\x1b[12;40R", "\x1b[?1;2$y", "\x1b[I", "\x1b[<35;10;4M"];
    const keys = ["\x1b[A", "\x1bOB", "\t", "\r", "\x03", "\x7f", "\x1b[200~\x1b[201~", "\x1b[M !!"];
    for (const input of [...empty, ...keys]) assert.equal(ShellScreen.carriesText(input), false, JSON.stringify(input));
    for (const input of ["y", "ok\r", "\x1bx", "é", "\x1b[200~secret\x1b[201~"])
      assert.equal(ShellScreen.carriesText(input), true, JSON.stringify(input));
  });
});

describe("the text of a screen", () => {
  it("joins a wrapped line, keeps the last state of a rewritten one and leaves the full screen out", async () => {
    const screen = ShellScreen.open({ cols: 40, rows: 5 });
    screen.feed(`${"x".repeat(95)}\r\n`);
    screen.feed("loading 10%\rloading 99%\r\n");
    screen.feed("\x1b[?1049hon the big screen\x1b[?1049l");
    screen.feed("after\r\n");
    const { text, wasFullScreen } = await screen.read();
    assert.deepEqual(text.split("\n"), ["x".repeat(95), "loading 99%", "after"]);
    assert.equal(wasFullScreen, true);
  });
});

describe("the rows", () => {
  const round = (stdout: string, exit = 0, stderr = ""): ReturnType<typeof ShellRow.parse> =>
    ShellRow.parse(ShellRow.output({ stdout, stderr, exit }));

  it("carry what printed through their escapes", () => {
    assert.deepEqual(round("a < b && c > d", 1), { kind: "output", stderr: "", exit: 1, stdout: "a < b && c > d" });
  });

  it("say nothing printed as the terminal does, and read that back as empty", () => {
    assert.equal(
      ShellRow.output({ stdout: "", exit: 0 }),
      "<bash-stdout>(Bash completed with no output)</bash-stdout><bash-stderr></bash-stderr><bash-exit-code>0</bash-exit-code>",
    );
    assert.deepEqual(round(""), { kind: "output", stderr: "", exit: 0, stdout: "" });
  });

  it("read a terminal's own row, which has no exit code", () => {
    assert.deepEqual(ShellRow.parse("<bash-stdout>ok</bash-stdout><bash-stderr>bad</bash-stderr>"), {
      kind: "output",
      stderr: "bad",
      stdout: "ok",
    });
  });

  it("cut big output down to a preview with its path, and keep the held-back line", () => {
    const stdout = `${"x".repeat(5000)}\n${ShellRow.HELD}`;
    const row = ShellRow.output({ stdout, exit: 0, saved: { path: "/tmp/one.txt", size: "5.0KB" } });
    assert.ok(row.length < 2500);
    const read = ShellRow.parse(row);
    assert.equal(read?.kind === "output" && read.saved?.path, "/tmp/one.txt");
    assert.equal(read?.kind === "output" && read.stdout.endsWith(ShellRow.HELD), true);
  });

  it("are read before any tag their output quotes", () => {
    const quoted = "<bash-stdout>&lt;command-name&gt;/x&lt;/command-name&gt;</bash-stdout><bash-stderr></bash-stderr>";
    assert.equal(readOut(quoted)[0]?.kind, "shell");
    assert.equal(readOut("<bash-input>ls</bash-input>")[0]?.kind, "shell");
    assert.equal(readOut("Ran abc for 3 ms")[0]?.kind, "said");
  });
});

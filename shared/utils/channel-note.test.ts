import assert from "node:assert/strict";
import { test } from "node:test";
import { ChannelNote } from "./channel-note.ts";

const hints = [
  { label: "Answer in its thread", command: 'sidecar task conv post "@Jude <reply>" --thread 931496fb' },
  { label: "Read what is new in the channel", command: "sidecar task conv channel --new" },
];

test("a note comes back apart as it was put together", () => {
  const words = "Jude `19384d90` (DL) in #conv: @Gus First.\n\nSecond, with **bold**.";
  assert.deepEqual(ChannelNote.parse(ChannelNote.format({ words, hints })), { words, hints });
});

test("text whose last block isn't all commands stays whole", () => {
  for (const text of [
    "one line",
    "First.\n\nSecond.",
    "First.\n\nSee: `a`\nand more words",
  ])
    assert.deepEqual(ChannelNote.parse(text), { words: text, hints: [] });
});

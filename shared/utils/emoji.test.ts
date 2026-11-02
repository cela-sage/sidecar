import assert from "node:assert/strict";
import { test } from "node:test";
import { Emoji } from "./emoji.ts";

test("a shortcode and the character it names parse to the same emoji, and anything else is refused", () => {
  assert.equal(Emoji.parse(":eyes:"), "👀");
  assert.equal(Emoji.parse(" 👀 "), "👀");
  assert.equal(Emoji.parse(":+1:"), "👍");
  assert.equal(Emoji.parse(":thumbsup:"), "👍");
  for (const text of ["ok", ":nope:", "👀👀", "1", "", ":eyes: :eyes:"]) assert.equal(Emoji.parse(text), undefined, text);
});

test("a sequence is one emoji whichever way it is typed: keycap, flag, joined, and a heart with or without its selector", () => {
  assert.equal(Emoji.parse("1️⃣"), "1️⃣");
  assert.equal(Emoji.parse("🇮🇹"), "🇮🇹");
  assert.equal(Emoji.parse("👩‍💻"), "👩‍💻");
  assert.equal(Emoji.parse("❤"), Emoji.parse(":heart:"));
  assert.equal(Emoji.parse("❤️"), Emoji.parse(":heart:"));
});

test("an emoji reads back its shortcode and a verdict only for ✅ 👍 and ❌ 👎", () => {
  assert.deepEqual(["🙋", "❤", "👍", "🫩"].map(Emoji.codeOf), ["raising_hand", "heart", "+1", undefined]);
  assert.equal(Emoji.parse("🫩"), "🫩");
  assert.deepEqual(["✅", "👍", "❌", "👎", "🎉", "👀"].map(Emoji.verdictOf), ["yes", "yes", "no", "no", undefined, undefined]);
  assert.deepEqual(["👍", "👎"].map(Emoji.codeOf), ["+1", "-1"]);
});

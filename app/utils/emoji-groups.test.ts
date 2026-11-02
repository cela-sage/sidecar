import assert from "node:assert/strict";
import { test } from "node:test";
import { gemoji } from "gemoji";
import { EmojiGroups } from "./emoji-groups.ts";

test("the seven tabs hold every emoji once, and Frequently used is the most used first, then the defaults", () => {
  assert.equal(
    EmojiGroups.tabs().flatMap((tab) => tab.emoji).length,
    gemoji.length,
  );
  const frequent = EmojiGroups.frequent({ "🦄": 3, "🧪": 1 }).map((one) => one.emoji);
  assert.deepEqual([frequent.length, frequent.slice(0, 3)], [18, ["🦄", "🧪", "✅"]]);
  assert.deepEqual(EmojiGroups.frequent({}).slice(0, 3).map((one) => one.emoji), ["✅", "👀", "👍"]);
});

test("a search finds an emoji by its shortcode, a part of its name, or a tag, the exact name first, and nothing for no word", () => {
  assert.equal(EmojiGroups.search(":eyes:")[0]?.emoji, "👀");
  assert.equal(EmojiGroups.search("raising_hand")[0]?.emoji, "🙋");
  assert.ok(EmojiGroups.search("raising").some((one) => one.emoji === "🙋"));
  assert.ok(EmojiGroups.search("happy").length > 0);
  assert.deepEqual(EmojiGroups.search("  "), []);
  assert.deepEqual(EmojiGroups.search("zzzzqqqq"), []);
});

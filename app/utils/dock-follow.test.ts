import assert from "node:assert/strict";
import { test } from "node:test";
import type { DockTab } from "../../shared/types/dock.ts";
import { DockFollow } from "./dock-follow.ts";

const online = { key: "aaaaaaaa", presence: "online" as const };
const offline = { key: "aaaaaaaa", presence: "offline" as const };
const thisWindow = "this-window";
const held = (key: string, window?: string): DockTab => ({
  id: key,
  project: "acme",
  kind: "session",
  title: key,
  key,
  ...(window ? { window } : {}),
});

test("a conversation online attaches, and the tab it has comes to the front", () => {
  assert.deepEqual(DockFollow.doorOf({ session: online, tabs: [held("bbbbbbbb")] }), { kind: "attach", key: online.key });
  const tab = held(online.key);
  assert.deepEqual(DockFollow.doorOf({ session: online, tabs: [held("bbbbbbbb"), tab] }), { kind: "show", tab });
});

test("no conversation, an offline one and one with no job attach nothing", () => {
  assert.deepEqual(DockFollow.doorOf({ tabs: [] }), { kind: "stay" });
  assert.deepEqual(DockFollow.doorOf({ session: offline, tabs: [] }), { kind: "stay" });
  assert.deepEqual(DockFollow.doorOf({ session: { ...online, archived: true }, tabs: [] }), { kind: "stay" });
});

test("the press on offer wakes an offline conversation, attaches an online one, and goes once a tab holds it", () => {
  assert.equal(DockFollow.offerOf({ session: offline, tabs: [] }), "wake");
  assert.equal(DockFollow.offerOf({ session: online, tabs: [] }), "attach");
  assert.equal(DockFollow.offerOf({ session: offline, tabs: [held(offline.key)] }), undefined);
  assert.equal(DockFollow.offerOf({ session: { ...offline, archived: true }, tabs: [] }), undefined);
  assert.equal(DockFollow.offerOf({ tabs: [] }), undefined);
});

test("moving on lets the automatic tab go and leaves a command's tab", () => {
  const moved = held("bbbbbbbb", thisWindow);
  const command = held("cccccccc");
  const tabs = [moved, command];
  assert.deepEqual(DockFollow.leaving({ session: online, tabs, isOpen: true, thisWindow }), [moved]);
  assert.deepEqual(DockFollow.leaving({ tabs, isOpen: true, thisWindow }), [moved]);
  assert.deepEqual(DockFollow.leaving({ session: { ...online, key: moved.key! }, tabs, isOpen: true, thisWindow }), []);
});

test("hiding the dock lets the automatic tab go, so the follower can hold the conversation", () => {
  const tab = held(online.key, thisWindow);
  assert.deepEqual(DockFollow.leaving({ session: online, tabs: [tab], isOpen: false, thisWindow }), [tab]);
});

test("a window never lets go of a tab another window opened, even with its own dock hidden", () => {
  const theirs = held("bbbbbbbb", "other-window");
  assert.deepEqual(DockFollow.leaving({ session: online, tabs: [theirs], isOpen: true, thisWindow }), []);
  assert.deepEqual(DockFollow.leaving({ session: online, tabs: [theirs], isOpen: false, thisWindow }), []);
});

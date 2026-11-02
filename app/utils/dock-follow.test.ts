import assert from "node:assert/strict";
import { test } from "node:test";
import type { DockTab } from "../../shared/types/dock.ts";
import { DockFollow } from "./dock-follow.ts";

const online = { key: "aaaaaaaa", presence: "online" as const };
const offline = { key: "aaaaaaaa", presence: "offline" as const };
const shell: DockTab = { id: "shell", project: "acme", kind: "shell", title: "zsh" };
const thisWindow = "this-window";
const held = (key: string, window?: string): DockTab => ({
  id: key,
  project: "acme",
  kind: "session",
  title: key,
  key,
  ...(window ? { window } : {}),
});

test("no conversation in front opens a shell, and a project that has a tab keeps it", () => {
  assert.deepEqual(DockFollow.doorOf({ tabs: [] }), { kind: "shell" });
  assert.deepEqual(DockFollow.doorOf({ tabs: [shell] }), { kind: "stay" });
});

test("a conversation online attaches, next to a shell too, and the tab it has comes to the front", () => {
  assert.deepEqual(DockFollow.doorOf({ session: online, tabs: [shell] }), { kind: "attach", key: online.key });
  const tab = held(online.key);
  assert.deepEqual(DockFollow.doorOf({ session: online, tabs: [shell, tab] }), { kind: "show", tab });
});

test("looking at an offline conversation does not wake it, and one click can", () => {
  assert.deepEqual(DockFollow.doorOf({ session: offline, tabs: [] }), { kind: "shell" });
  assert.deepEqual(DockFollow.doorOf({ session: offline, tabs: [shell] }), { kind: "stay" });
  assert.ok(DockFollow.canWake({ session: offline, tabs: [shell] }));
  assert.ok(!DockFollow.canWake({ session: online, tabs: [] }));
  assert.ok(!DockFollow.canWake({ session: offline, tabs: [held(offline.key)] }));
});

test("a conversation with no job gets a shell, since claude attach cannot open it", () => {
  const session = { ...online, archived: true };
  assert.deepEqual(DockFollow.doorOf({ session, tabs: [] }), { kind: "shell" });
  assert.ok(!DockFollow.canWake({ session: { ...offline, archived: true }, tabs: [] }));
});

test("moving on lets the automatic tab go and leaves a command's tab", () => {
  const moved = held("bbbbbbbb", thisWindow);
  const command = held("cccccccc");
  const tabs = [moved, command, shell];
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

test("the tab that is leaving does not count, so a move to an offline conversation still gets a shell", () => {
  assert.deepEqual(DockFollow.doorOf({ session: offline, tabs: [held("bbbbbbbb", thisWindow)] }), { kind: "shell" });
});

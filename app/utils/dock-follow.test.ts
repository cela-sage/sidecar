import assert from "node:assert/strict";
import { test } from "node:test";
import type { DockTab } from "../../shared/types/dock.ts";
import { DockFollow } from "./dock-follow.ts";

const online = { key: "aaaaaaaa", presence: "online" as const };
const offline = { key: "aaaaaaaa", presence: "offline" as const };
const shell: DockTab = { id: "shell", project: "acme", kind: "shell", title: "zsh" };
const held = (key: string, automatic?: boolean): DockTab => ({
  id: key,
  project: "acme",
  kind: "session",
  title: key,
  key,
  ...(automatic ? { automatic } : {}),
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
  const moved = held("bbbbbbbb", true);
  const command = held("cccccccc");
  const tabs = [moved, command, shell];
  assert.deepEqual(DockFollow.leaving({ session: online, tabs, isOpen: true }), [moved]);
  assert.deepEqual(DockFollow.leaving({ tabs, isOpen: true }), [moved]);
  assert.deepEqual(DockFollow.leaving({ session: { ...online, key: moved.key! }, tabs, isOpen: true }), []);
});

test("hiding the dock lets the automatic tab go, so the follower can hold the conversation", () => {
  const tab = held(online.key, true);
  assert.deepEqual(DockFollow.leaving({ session: online, tabs: [tab], isOpen: false }), [tab]);
});

test("a snapshot with no tab left reopens the dock, online or offline, and never wakes", () => {
  const { doorAfterSnapshot } = DockFollow;
  assert.deepEqual(doorAfterSnapshot({ session: online, tabs: [] }), { kind: "attach", key: online.key });
  assert.deepEqual(doorAfterSnapshot({ session: offline, tabs: [] }), { kind: "shell" });
  assert.deepEqual(doorAfterSnapshot({ tabs: [] }), { kind: "shell" });
});

test("a snapshot with a tab standing changes nothing, so a shell the user picked stays in front", () => {
  const { doorAfterSnapshot } = DockFollow;
  assert.deepEqual(doorAfterSnapshot({ session: online, tabs: [shell, held(online.key)] }), { kind: "stay" });
  assert.deepEqual(doorAfterSnapshot({ session: online, tabs: [shell] }), { kind: "stay" });
  assert.deepEqual(doorAfterSnapshot({ session: online, tabs: [held("bbbbbbbb", true)] }), {
    kind: "attach",
    key: online.key,
  });
});

test("the tab that is leaving does not count, so a move to an offline conversation still gets a shell", () => {
  assert.deepEqual(DockFollow.doorOf({ session: offline, tabs: [held("bbbbbbbb", true)] }), { kind: "shell" });
});

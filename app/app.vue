<script lang="ts" setup>
import { isSearchKey, kOf } from "~~/lib/web/page/keys";

const search = $search();
const chief = $chief();
const toasts = $toasts();
const follow = $follow();
const task = $task();
const busy = $busy();
const presence = $presence();
const questions = $questions();
const logins = $logins();
const seen = $seen();
const raised = $raised();
const helpers = $helper();
const channel = $channel();
const notices = $notices();
const dock = $dock();
const runs = $runs();
const shell = $shell();
const { tab } = $git();
const blocked = $blocked();
const stopped = $stopped();
const commands = $commands();
const usage = $usage();
const account = $account();
const claude = $claude();
const setup = $setup();
const flow = $projectFlow();
const proposal = $projectProposal();
const sidecar = $sidecar();
const comment = $comment();

// The installed app's title bar takes the canvas, so it follows the theme toggle rather than the OS.
const titleBar = ref<string>();
const readTheme = (): void => {
  titleBar.value = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim();
};
const themes = new MutationObserver(readTheme);
onMounted(() => {
  readTheme();
  themes.observe(document.documentElement, { attributeFilter: ["data-theme"], attributes: true });
});
onBeforeUnmount(() => themes.disconnect());

useHead({
  link: [
    { href: "/manifest.webmanifest", rel: "manifest" },
    { href: "/icons/sidecar.svg", rel: "icon", type: "image/svg+xml" },
    { href: "/icons/sidecar-192.png", rel: "apple-touch-icon" },
  ],
  meta: [{ content: titleBar, name: "theme-color" }],
});

const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

const typing = (event: KeyboardEvent): boolean => {
  return event.target instanceof Element && Boolean(event.target.closest(EDITABLE));
};

// The physical key, since ⌥ held over it turns the c of its release into a ç on a Mac.
let armKey: string | undefined;

// ⌘⇧K means comment everywhere: an editor notes its selection itself, so what reaches here arms the picker.
// A held key auto-repeats into the popover its own click focused.
const onKeyDown = (event: KeyboardEvent): void => {
  const meta = event.metaKey || event.ctrlKey;
  if (event.key === "Alt") {
    comment.isWide = true;
    return;
  }
  if (armKey && event.code === armKey) {
    event.preventDefault();
    return;
  }
  if (kOf(event) === "comment") {
    event.preventDefault();
    if (task.isEditing) return task.askTune();
    if (comment.openOffer()) return;
    if (comment.isInlineArmed) {
      comment.isInlineAsk = true;
      return;
    }
    if (comment.isArmed) comment.disarm();
    else comment.arm();
    return;
  }
  if (isSearchKey(event)) {
    event.preventDefault();
    search.open();
    return;
  }
  if (event.key === "Escape") {
    if (comment.dismiss()) event.preventDefault();
    return;
  }
  if (meta || event.altKey || typing(event)) return;
  if (event.key.toLowerCase() === "c" && !event.repeat) {
    armKey = event.code;
    comment.arm(true);
  }
};

// Caught on the way down, before Monaco's ⌘K chords or the terminal can take it.
const onPromptKey = (event: KeyboardEvent): void => {
  if (kOf(event) !== "prompt") return;
  event.preventDefault();
  event.stopPropagation();
  chief.call();
};

const onKeyUp = (event: KeyboardEvent): void => {
  if (event.key === "Alt") comment.isWide = false;
  if (!armKey || event.code !== armKey) return;
  armKey = undefined;
  comment.release();
};

const BLUR_SETTLE_MS = 100;

// A held key loses its keyup on blur, so blur disarms, but a click into the page or back into the prompt blurs the window without leaving the app. The focus settles a tick later, so only a window that still has no focus then is a real leave.
const onBlur = (): void => {
  armKey = undefined;
  comment.isWide = false;
  setTimeout(() => {
    if (document.hasFocus() || document.activeElement?.matches("iframe, webview")) return;
    comment.disarm();
  }, BLUR_SETTLE_MS);
};

useEvents().on("artifact.created", ({ data, key = sidecar.sessionKey }) => {
  if (data.isLink || helpers.isAny(key)) return;
  const elsewhere = key === sidecar.sessionKey ? undefined : sidecar.sessionOf(key);
  toasts.notify({
    open: () => follow.show({ key, slug: data.slug }),
    text: elsewhere ? `New artifact in ${nameOf(elsewhere)} · ${data.title}` : `New artifact · ${data.title}`,
  });
});

const route = useRoute();
watch(
  () => route.hash,
  (hash) => {
    const to = ChannelLink.parse(hash);
    if (!to) return;
    void navigateTo({ path: route.path, query: route.query, hash: "" }, { replace: true });
    channel.land(to);
  },
  { immediate: true },
);

follow.listen();
const events = useEvents();
events.on("conversation.changed", ({ data }) => {
  busy.heard(data);
  presence.heard(data);
});
events.on("conversation.unseen", ({ data }) => seen.heard(data));
events.on("dock.changed", ({ data }) => dock.heard(data));
events.on("channel.changed", ({ data }) => raised.heard(data));
events.on("channel.changed", ({ data }) => channel.heard(data));
events.on("look.changed", () => void channel.load());
events.on("channel.raised", () => void notices.load());
events.on("channel.changed", ({ data }) => notices.heard(data));
events.on("task.changed", () => void notices.load());
events.on("task.escalated", () => void notices.load());
events.on("task.decided", () => void notices.load());
events.on("helper.changed", () => void helpers.load());
events.on("notices.changed", () => void notices.load());
events.on("runs.changed", ({ data }) => void runs.load(data.project));
events.on("projects.changed", () => void task.reloadProjects());
events.on("proposal.changed", ({ data }) => proposal.heard(data));
events.on("shell.changed", () => shell.heard());
events.on("git.changed", ({ data }) => tab.heard(data.key));
events.on("blocked.changed", () => void blocked.load());
events.on("conversation.changed", () => void stopped.hear());
events.on("agent.changed", () => void stopped.hear());
events.on("question.changed", ({ data }) => questions.hear(data));
events.on("commands.changed", ({ data }) => commands.heard(data));
events.on("usage.changed", ({ data }) => usage.heard(data));
// Where Chief of Staff asked for the sign-in, it says itself how that went.
events.on("account.changed", ({ data }) => {
  if (flow.step !== "setup") account.heard(data);
  logins.account(data);
  void setup.load();
});
events.on("login.changed", ({ data }) => logins.hear(data));
events.on("claude.changed", ({ data }) => claude.heard(data));
events.on("setup.changed", ({ data }) => setup.heard(data));
events.on("claude.updated", ({ data }) => claude.updated(data));
// A restarted server's bus starts empty, so every open of the stream takes its snapshot again.
events.onReady(() => {
  void usage.reload();
  void busy.load();
  void seen.load();
  void raised.load();
  void helpers.load();
  void notices.load();
  void channel.load();
  void dock.load();
  shell.heard();
  void blocked.load();
  void stopped.load();
  void questions.load();
  void logins.load();
  void claude.load();
  void setup.load();
});

onMounted(() => {
  window.addEventListener("keydown", onPromptKey, true);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  onScopeDispose(() => {
    window.removeEventListener("keydown", onPromptKey, true);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
  });
});
</script>

<template>
  <NuxtPage />

  <!-- Viewport overlays, not islands: they answer to the window rather than to the
       content column, so the layout shell deliberately does not bound them. -->
  <OrgConversationMenu />
  <FileMenu />
  <CommentMode />
  <ChromeToaster />
  <PreviewOverlay />
  <SearchPanel v-if="search.isOpen" />
</template>

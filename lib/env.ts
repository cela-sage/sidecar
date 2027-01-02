import z from "zod";

const DAY_MS = 24 * 60 * 60_000;

export const CLAUDE_HOLDS = [
  "DISABLE_AUTOUPDATER",
  "DISABLE_UPDATES",
  "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
] as const;

const read = (...names: string[]): string | undefined => names.map((name) => process.env[name]).find(Boolean);

const wait = (name: string, fallback: number): number =>
  z.coerce.number().nonnegative().catch(fallback).parse(read(name));

// A sweep at 0 ms would never rest, so what repeats takes only more than that.
const every = (name: string, fallback: number): number =>
  z.coerce.number().positive().catch(fallback).parse(read(name));

const Port = z.coerce.number().int().min(1).max(65_535).optional().catch(undefined);

type Passed = Partial<Record<string, string>>;

const isSet = (pair: [string, string | undefined]): pair is [string, string] => typeof pair[1] === "string";

const inherit = (added: Passed = {}, isKept: (name: string) => boolean = () => true): Record<string, string> =>
  Object.fromEntries(
    [...Object.entries(process.env).filter(([name]) => isKept(name)), ...Object.entries(added)].filter(isSet),
  );

const KEPT = new Set(["CLAUDE_BIN", "CLAUDE_CONFIG_DIR"]);
const DROPPED = ["CLAUDE", "DIRENV_"];

/** This process's environment for a shell of the user's, which the server's own Claude session and direnv folder would leak into. */
const forShell = (added: Passed = {}): Record<string, string> =>
  inherit(added, (name) => KEPT.has(name) || !DROPPED.some((prefix) => name.startsWith(prefix)));

export const Env = {
  asks: { apartMs: wait("SIDECAR_ASKS_APART_MS", 3000) },
  brief: { budgetMs: wait("SIDECAR_BRIEF_BUDGET_MS", 90_000) },
  build: {
    commit: read("SIDECAR_COMMIT"),
    isDesignInstalled: !!read("SIDECAR_DESIGN_INSTALLED"),
    notaryProfile: read("SIDECAR_NOTARY_PROFILE") ?? "sidecar-notary",
    nuxtDir: read("SIDECAR_NUXT_DIR") ?? ".nuxt",
    outputDir: read("SIDECAR_BUILD_DIR") ?? ".output",
    slots: Number(read("SIDECAR_BUILD_SLOTS")) || 2,
  },
  channel: { reactionMs: wait("SIDECAR_REACTION_DEBOUNCE_MS", 3000) },
  claude: {
    binary: read("CLAUDE_BIN"),
    casks: read("SIDECAR_CLAUDE_CASKS") ?? "https://formulae.brew.sh/api/cask",
    checkMs: every("SIDECAR_CLAUDE_CHECK_MS", 60 * 60_000),
    configDir: read("CLAUDE_CONFIG_DIR"),
    entrypoint: read("CLAUDE_CODE_ENTRYPOINT"),
    installer: read("SIDECAR_CLAUDE_INSTALLER"),
    isHeld: !!read(...CLAUDE_HOLDS),
    registry: read("SIDECAR_CLAUDE_REGISTRY") ?? "https://registry.npmjs.org/@anthropic-ai/claude-code",
    releases: read("SIDECAR_CLAUDE_RELEASES") ?? "https://downloads.claude.ai/claude-code-releases",
    session: read("CLAUDE_CODE_SESSION_ID") ?? "",
    settleMs: wait("SIDECAR_CLAUDE_SETTLE_MS", 2 * 60_000),
    tmpDir: read("CLAUDE_CODE_TMPDIR") ?? "/tmp",
  },
  context: {
    coldMs: wait("SIDECAR_CONTEXT_COLD_MS", 50 * 60_000),
    compactMs: wait("SIDECAR_CONTEXT_COMPACT_MS", 3 * 60_000),
    leadTokens: wait("SIDECAR_CONTEXT_LEAD", 120_000),
    longTokens: wait("SIDECAR_CONTEXT_LONG", 200_000),
    openedMs: wait("SIDECAR_CONTEXT_OPENED_MS", 60_000),
    settleMs: wait("SIDECAR_CONTEXT_SETTLE_MS", 1500),
  },
  events: {
    keptMs: wait("SIDECAR_EVENTS_DAYS", 7) * DAY_MS,
    retryMs: wait("SIDECAR_EVENTS_RETRY_MS", 1000),
  },
  forShell,
  inherit,
  log: { leftoversMs: every("SIDECAR_LEFTOVERS_MS", 10 * 60_000) },
  machine: { chrome: read("CHROME_PATH"), path: read("PATH") ?? "", shell: read("SHELL") ?? "/bin/zsh" },
  message: {
    answerMs: wait("SIDECAR_MESSAGE_ANSWER_MS", DAY_MS),
    apartMs: wait("SIDECAR_MESSAGE_APART_MS", 1500),
    exampleMs: wait("SIDECAR_MESSAGE_EXAMPLE_MS", 800),
    longestMs: wait("SIDECAR_MESSAGE_LONGEST_MS", 3000),
    modMs: wait("SIDECAR_MOD_MS", 60_000),
    perCharacterMs: wait("SIDECAR_MESSAGE_CHARACTER_MS", 25),
    reactionMs: wait("SIDECAR_CHAT_REACTION_MS", 1200),
    sentMs: every("SIDECAR_SENT_MS", 120_000),
    trailMs: wait("SIDECAR_MESSAGE_TRAIL_MS", 7000),
    verdictMs: wait("SIDECAR_VERDICT_MS", 3000),
  },
  notice: { leadMs: wait("SIDECAR_LEAD_MS", 600_000) },
  owner: {
    check: read("SIDECAR_OWNER_CHECK"),
    heldMs: every("SIDECAR_OWNER_HELD_MS", 300_000),
    standIn: read("SIDECAR_OWNER_STAND_IN"),
    timeoutMs: every("SIDECAR_OWNER_MS", 60_000),
  },
  plan: {
    everyMs: every("SIDECAR_PLAN_MS", 3 * 60_000),
    lookedMs: every("SIDECAR_PLAN_LOOKED_MS", 60_000),
    recountMs: every("SIDECAR_PLAN_RECOUNT_MS", 60_000),
    refusedMs: every("SIDECAR_PLAN_REFUSED_MS", 5 * 60_000),
  },
  search: {
    delayMs: wait("SIDECAR_SEARCH_DELAY_MS", 30_000),
    restMs: every("SIDECAR_SEARCH_REST_MS", 60_000),
  },
  sense: { idleMs: every("SIDECAR_SENSE_IDLE_MS", 5 * 60_000) },
  server: {
    aloneMs: every("SIDECAR_ALONE_MS", 5 * 60_000),
    devPeerSecret: read("SIDECAR_DEV_PEER_SECRET"),
    holdWritesMs: wait("SIDECAR_HOLD_WRITES_MS", 0),
    host: read("NITRO_HOST", "HOST"),
    launchdJob: read("XPC_SERVICE_NAME"),
    port: Port.parse(read("NITRO_PORT", "PORT")),
    /** The second name is how Claude Code hands a plugin's hook the plugin's own setting. */
    url: (read("SIDECAR_URL", "CLAUDE_PLUGIN_OPTION_URL") ?? "http://sidecar.localhost:4747").replace(/\/$/, ""),
    waitMs: wait("SIDECAR_WAIT_MS", 30_000),
  },
  sidecar: {
    artifacts: read("SIDECAR_ARTIFACTS"),
    isEcho: read("SIDECAR_LAUNCH") === "echo",
    probe: read("SIDECAR_PROBE"),
    root: read("SIDECAR_ROOT"),
  },
  sleeper: {
    againMs: wait("SIDECAR_SLEEPER_AGAIN_DAYS", 7) * DAY_MS,
    asleepMs: wait("SIDECAR_SLEEPER_DAYS", 14) * DAY_MS,
    enoughBytes: wait("SIDECAR_SLEEPER_GB", 1) * 1024 ** 3,
    sweepMs: every("SIDECAR_SLEEPER_SWEEP_MS", 600_000),
  },
  maker: {
    apartMs: wait("SIDECAR_MAKER_APART_MS", 60_000),
    delayMs: wait("SIDECAR_MAKER_DELAY_MS", 30_000),
  },
  news: {
    folderMs: wait("SIDECAR_FOLDER_NEWS_MS", 3000),
    graceMs: wait("SIDECAR_NEWS_GRACE_MS", 60_000),
    settleMs: wait("SIDECAR_NEWS_SETTLE_MS", 300),
    transcriptMs: wait("SIDECAR_TRANSCRIPT_NEWS_MS", 5000),
  },
  // The longest a tool call runs before Claude Code ends it, so an open turn silent past it is a loop that died.
  specialist: { staleMs: every("SIDECAR_SPECIALIST_STALE_MS", 600_000) },
  spend: {
    apartMs: wait("SIDECAR_SPEND_APART_MS", 60_000),
    delayMs: wait("SIDECAR_SPEND_DELAY_MS", 30_000),
  },
  sweep: {
    everyMs: every("SIDECAR_SWEEP_MS", 60_000),
    settleMs: wait("SIDECAR_SWEEP_SETTLE_MS", 500),
  },
  ticket: {
    stillMs: every("SIDECAR_TICKET_STILL_MS", 20 * 60_000),
    turnMs: wait("SIDECAR_TICKET_TURN_MS", 2 * 60_000),
  },
  update: {
    againMs: every("SIDECAR_UPDATE_AGAIN_MS", 5 * 60_000),
    everyMs: every("SIDECAR_UPDATE_MS", 4 * 60 * 60_000),
    isElsewhere: !!read("SIDECAR_UPDATE_SITE"),
    site: read("SIDECAR_UPDATE_SITE") ?? "https://sidecar.madong.me",
    wakeMs: wait("SIDECAR_UPDATE_WAKE_MS", 30_000),
  },
};

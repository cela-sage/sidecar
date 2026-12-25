# Sidecar repo

**Purpose:** conventions for working in Sidecar: the Nuxt app, its CLI, the Electron shell and the Claude Code mod that ship as one plugin.
**Loads:** when you touch any file under `projects/Cela/sidecar`.
**Never put here:** global behaviour goes to `~/.claude/CLAUDE.md` · code and TS style go to `~/.claude/on-demand/code-style.md` · the modes system goes to the mode plugin's own repo · the Cela product domain goes to `projects/Cela/CLAUDE.md`.

GitHub `cela-sage/sidecar`.

---

## Naming · fires: on every user-facing string and new code

The product, its CLI and its plugin are **Sidecar**, a proper noun that takes no article: never "the sidecar", and never "the Sidecar app" or "the Sidecar server" either, so a string says "Sidecar keeps the text" and "Sidecar's server". Lowercase `sidecar` is only the command, a path or an identifier. It is never "Mode": Mode is a separate plugin Sidecar only talks to through `mode forget` when a conversation is removed.

## The app · fires: when code asks where Sidecar runs

Sidecar runs only as the Electron shell in `desktop/` around the Nuxt app, so `window.sidecarShell` is always there and code never branches on a browser. A Web artifact is a real top-level page in a `<webview>`, signed in with imported Chrome cookies.

## Where logic lives · fires: on every feature, before choosing a side

The backend holds every business rule and every touch on the user's machine: Sidecar's server decides, and the shell's main process in `desktop/` does what only an app can, such as showing a notification. `app/` holds UI and UX logic alone, so a page shows what the server says and sends it what the user did.

## One way for each thing · fires: before code reads, asks, runs, keeps, waits for or says something

Each of these has one way, so new code takes it, and a way that lacks something is extended in its own file, never written beside. Lint refuses the others where the last column says so, from `tools/lint/standards.ts`.

| Domain                                   | The way                                                                                                                                  | Lives in                            | Lint |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---- |
| Asking the server, in the app            | `useApi(() => api.git.view(key))`, `useAction`, `useApiBook`                                                                             | `shared/api`                        | yes  |
| Asking the server, in the CLI            | `ServerCall.ask({ path, reply })`, and `ServerCall.say(path, body)` for a thing done that is only confirmed                              | `cli/client.ts`                     |      |
| A command's words, in the CLI            | `Args.read(args, { text, lists, switches })`, and `Args.textOf(from)` for a file or what is piped in                                     | `cli/args.ts`                       |      |
| Answering either                         | `route({ slug: Param, body: Body }, …)`, `ownRoute`, `gitRoute`                                                                          | `server/utils/route.ts`             |      |
| Refusing                                 | `throw new Refusal("why, as the user reads it")`                                                                                         | `lib/refusal.ts`                    |      |
| A variable of the environment            | `Env.server.url`, and `Env.inherit({ … })` for a program started from here                                                               | `lib/env.ts`                        | yes  |
| Git                                      | `Git.read(dir, "log", …)`, `Git.ask` where a refusal is an answer, `Git.shaOf(dir, ref)`, `Git.isClean(dir)`, `Git.readSync` in a script | `lib/git.ts`                        | yes  |
| Any other program                        | its own module: `Host.run` for Claude Code, `Processes`, `Disk`, `Mac`, `NotebookPython`, `Mode`, which run it with `Command`            | `lib/claude.ts`, `lib/processes.ts` | yes  |
| Doing it again                           | `Pace.until` it is so, `Pace.kept(ms)`, `Pace.tries(ms)`, one `Pace.shared()` run                                                        | `lib/pace.ts`                       |      |
| Hearing what happened, on the server     | `Events.follow(topics, (landed) => …)`, which hands back its stop                                                                        | `server/db/events.ts`               |      |
| A conversation, on the server            | `sessionOf(key)`, `onlineKeys()`                                                                                                         | `server/utils/conversation/list`    |      |
| A conversation or a page, in the app     | `$sidecar().sessionOf(key)`, `$sidecar().metaOf(slug)`                                                                                   | `app/stores/sidecar.ts`             |      |
| State that components share              | a store, `$toasts`, or a domain's stores behind one call, `const { commit, log } = $git()`, never `useState`                             | `app/stores`                        | yes  |
| What the window remembers after a reload | a field of `$saved`, `$saved().dock.height`                                                                                              | `app/stores/saved.ts`               | yes  |
| What is picked beside each conversation  | `$picks().file`                                                                                                                          | `app/stores/picks.ts`               |      |
| A date, a time or how long               | `When.stamp(at)`, `When.elapsed(ms)`, `When.full()` for an agent                                                                         | `shared/utils/when.ts`              | yes  |
| Tokens, money and disk                   | `Count.whole(tokens)`, `Count.money(usd)`                                                                                                | `shared/utils/count.ts`             |      |
| What broke, was refused or was slow      | `console.error("[git] …", error)` where it is handled, which the log hears, and `Log.note({ kind, … })` for a fact                       | `lib/log`                           |      |
| Marking up words in a text, in the app   | `ProseWords.mark(nodes, { split, verbatim, whole })`                                                                                     | `app/utils/markdown/ref/words.ts`   |      |
| Lists, objects and words                 | es-toolkit and the helpers of the Shared helpers section                                                                                 | `shared/utils`                      |      |

## Asking the server · fires: on every call from `app/` or `desktop/` to Sidecar's server

Every call is a function in `shared/api`, one file per domain, and a fetch is written nowhere else in `app/`, `desktop/` or `shared/`. A function names what the server is asked and types its answer, `git.switch(key, name)`, so a caller never holds a path. The page's `api` in `app/composables/api` lists every domain, and the shell's in `desktop/src/api.ts` the ones it asks, sent with the app's token. In `app/`, a component or a store hands it to one of three: `useApi(() => api.git.view(key))` for an answer the screen shows, read again on `refresh` or when what it watches changes, `const { run: switchBranch } = useAction(api.git.switch)` for what a press does, whose `run` throws so the caller says the failure beside the press, and `useApiBook(api.conversation.receipts)` for one answer per key. What stands in for a refused answer is a `.catch` inside the function given to `useApi`. Lint refuses a fetch anywhere else, and in `app/` a bare `api` call. An `EventSource` or a socket that stays open is not a call, so it opens where it is used, and neither is the shell's hello, whose connection is what proves the app.

## Answering the app and the CLI · fires: on every file in `server/api`

A route is `route(asks, handler)` from `server/utils/route.ts`, or `ownRoute` where only Sidecar's signed page may call. `asks` holds a zod schema for each name in the path, for the `body` and for the `query`, `route({ slug: Param, body: Body }, ({ slug, body }) => …)`, so the handler gets them read and typed, and a bad request is a 400 before it runs. A conversation's key is `SessionKey`, any other name `Param`. A route on a conversation's folder is `gitRoute`, which hands over `cwd` and `onChange`. What the domain refuses is a thrown `Refusal`, which becomes a 409 with its words, so a handler catches nothing. A route that asks for nothing is a plain `defineEventHandler`.

## Design · fires: on every component, style or animation in `app/`

The app is built on `@cela/design`, Ink. `app/assets/css/main.css` imports `tailwindcss`, then `@cela/design/css`, then `@cela/design/css/tailwind`, then `sidecar.css`, so Tailwind's own palette, radius and shadow scales are off and every colour, radius, shadow, duration and ease is an Ink token (`bg-surface`, `text-ink-secondary`, `border-line`, `rounded-md`, `shadow-float`, `duration-quick`, `ease-out`), and every type style an `ink-text-*` utility. A component is imported by name where it is used, `import { Button, Tooltip } from "@cela/design"`, and an icon is an Ink icon name, on `Icon` or a component's `icon` prop. Where an Ink component cannot hold what Sidecar needs, Sidecar puts Ink's own classes on its markup (`ink-menu__*`, `ink-kbd`) instead of drawing a look of its own.

Sidecar adds only what Ink lacks. `Popover` in `app/components/popover.vue` is Ink's `Popover` with Sidecar's overlay layer for Escape, and a menu inside it is Ink's `MenuList` with `MenuItem`, `MenuLabel`, `MenuSeparator` and `MenuField`. A menu at a point is Sidecar's `Popover` with `at` from `useMenuAt`. A pane's head takes `window-head` from `sidecar.css`, which moves the window where nothing in it is pressed. Work in progress takes Ink's `ink-breathe`, since nothing in the interface spins, and `sidecar.css` adds `state-line` for an empty or waiting state as one line in `ink-secondary`. An icon button is named by a `Tooltip` around it, with `kbd` where it has a key, and a raised container sets `--ink-fill: var(--surface)` so the controls inside it step down. An agent's face is `AgentAvatar` bound to `faceOf({ name, role, state })` from `app/utils/face.ts`, whose role key is required, so one agent draws one face everywhere. Keys come from `useShortcuts` and `Layer` in `app/composables/chrome/shortcut/`, scoped with `{ target }`, and motion that script runs reads its timing from `Motion` in `app/utils/motion.ts`, which reads Ink's tokens. The screens follow the design that the Design section of `projects/Cela/CLAUDE.md` names.

## Names · fires: when writing a doc or a user-facing string

Nothing in the tree names a client, a ticket, a person or a private path, because every old commit stays readable to anyone given access. What the CLI and the notes call the user comes from `SidecarConfig.user()`.

## The ask · fires: on every ask from the user, and on every line added to a rule, a role file, a doc or a comment

The user's ask is the spec: do it as asked, add to it where it helps and never give a smaller, safer or easier version instead, and name a part you cannot do in one sentence, with what blocks it, beside the closest thing. A line you add is about something that is there, what a seat does or what the code does. What Sidecar lacks, what a change removed and what a thing used to be get no line, because absence is implicit, so only a rule that forbids something names what must stay out.

## Tests · fires: on every change, before writing a test

Sidecar has no tests and no test runner, so never add a test file or a runner, even where a style or mode asks for tests, and add a fixture only to `tools/fixtures`, which feeds the save check and nothing else, since `node tools/editor/save.ts` opens it beside the artifacts folder for text no document there holds yet. `tools/mod/allow.ts` is the other check of that kind, a table of shell lines the mod's allow must pass or refuse, which `pnpm check:mod` runs. `pnpm evals` checks how agents text: it plays the made-up chats of `tools/evals/moments/` to real agents on this checkout's prompts, on this Mac's Claude login, and marks what they send, so it runs after a change to `message/told.ts`, `rules/sidecar.md`, a role file or a voice, with `--only` for the chats the change touches and `--times 3` where a miss could be luck. A turn that leaves the user with neither a message nor a reaction fails its chat whatever the other runs did. A new chat is made up, never copied from a real one, and ships a good and a dull reply, which `pnpm evals --examples` must tell apart. A change is proven by `pnpm typecheck`, `pnpm build` and running it for real.

## Lint · fires: before every push, and on every domain pass

`pnpm check` is the gate before every push: ESLint with the rules of `code-style.md`, `pnpm check:structure` with the name rules in the Names section of `ARCHITECTURE.md`, prettier, the app's, plugin's, mod's and desktop shell's typechecks, and knip. The mod's needs the engine's `claude-code` types, which `tools/mod/types.ts` lays with their built-in tools from the newest copy a session wrote, so it fails until a session on this Mac has loaded the plugin-authoring skill. It never takes the MCP listing a session writes beside a mod it loads, because that is one session's servers and `actOnMcp` calls whichever server the page names. Every miss `main` held when the gate landed is listed, lint's in `eslint-suppressions.json`, the name rules' in `structure-suppressions.json` and prettier's at the end of `.prettierignore`, whose length `structure-suppressions.json` holds as `prettier-ignored`. A new miss fails and a fixed one passes, so a feature never edits a list. A domain pass leaves all three smaller, never bigger: it deletes its folder's lines from `.prettierignore` and runs `prettier --write` on that folder, then runs `pnpm lint:prune` and `pnpm check:structure --prune`, which also writes the lower length. Nothing is ever added to a list, by hand or with `--suppress-all`. The lists are keyed by path, so a move runs `pnpm lint:move` after `git mv`, which carries every staged rename to its new path in all three lists and keeps the move a commit that changes no content. The config reads `.nuxt/eslint.config.mjs`, which `pnpm install` writes. Prettier keeps a tag's brackets whole and takes no line break in a template for a space, so text that has to touch a tag stands in a tag of its own, `<strong>{{ lead }}</strong>` then `<span>{{ text }}</span>`. `tools/pre-push.ts` lints the files a push changes, and it waits on the maintainer before it goes into the hook.

## Pull requests · fires: when opening one, and on every commit pushed straight to `main`

The title is the line the changelog tells the user, because `tools/version.ts` writes a release's entry in `CHANGELOG.md` from the titles of the pull requests in it, and from the subjects of what was pushed straight to `main`. So it reads `type(scope): description`, and the description says on its own what changed for the user, with a command or a path in backticks. The details go in the pull request's description, which the entry links to. Never edit `CHANGELOG.md` or a version number by hand, because two pull requests that write on the same line conflict.

`ARCHITECTURE.md` says how the parts fit together. Update it only when that changes: another process, another place where state lives, another word in Names, or another way through the code that a walk follows. A feature, a file or a route inside a domain it already names changes nothing there.

GitHub runs `pnpm check:mod` on every pull request merged with the latest `main`, and again on every open one each time `main` moves, so a red check there means the two together break the mod, and the cure is to rebase and fix it. One that conflicts with `main` gets a red `merges with the latest main` instead, and a rebase clears it.

## Dependencies · fires: when a commit adds or changes a dependency

Work happens on `main` in this checkout, and every agent's `sidecar` CLI runs from it, so a commit that adds or changes a dependency runs `pnpm install --frozen-lockfile` straight after, or the CLI fails with a missing module until it does.

## Shared helpers · fires: before writing a helper for lists, objects, numbers or words

The platform comes first (`Map.groupBy`, `toSorted`, `Intl`), then es-toolkit (`uniq`, `sortBy`, `orderBy`, `maxBy`, `clamp`, `omit`, `partition`), imported by name where it is used. Its sorts compare with `<`, which suits numbers, booleans and ISO dates, so names a person reads sort with `localeCompare`. A line in the interface or a message takes `plural`, `does` for the verb after a count, `andList`, `oneLine`, `clip` and `shorten` from `shared/utils/text.ts`, and the app's word for a first capital is `capital`. A new id is `mintId(chars)` and a commit's short name `shortSha`, from the same file, and a file's name without its extension is `stemOf` from `lib/file.ts`. A field that is there only when it holds something is `...filled({ reason })` from `shared/utils/filled.ts`. A text cut around its mentions, links or images goes through `Spans`, a stream that reconnects through `Stream.keep`, a sweep that runs when events land through `EventSweep`, and who answers for a seat is `Seated.latestFirst`. The mod runs with no `node_modules`, so `hooks/` and the files it imports values from, the ones of `shared/utils/channel`, `shared/utils/permission.ts`, `shared/utils/conversation/message/tool.ts` and `lib/json.ts`, import no package.

## The mod · fires: when touching `hooks/`, `types/` or `rules/sidecar.md`

`hooks/` is the Claude Code mod, one hooks module in `hooks/register.tsx`, and the repo root is the plugin, so `bin/sidecar` is found from `$.plugin.root`, which is the path the plugin was installed by and can be a symlink to the checkout, so the allow takes `bin/sidecar` under both. A change there is live in the next session, and an agent that is running loads it once Sidecar restarts, because the server's build holds a hash of the code the mod loads. A function the engine hands `$` to is a `function` declaration, because past an import the engine follows `$` only into one, and `pnpm check:mod` runs its `claude plugin validate .`, which refuses anything else. `hooks/permission/allow.ts` allows a seated conversation's `sidecar` command at `tool.check`, where every part of the line is the CLI or a `cd`, `cat`, `printf`, `head` or `tail` around it, so a verb that changes something outside the sidecar keeps a gate in the CLI, or stays with the classifier in that file's `HELD`.

## Agent prompts · fires: when touching `agents/*.md`

Every role file in `agents/` follows one schema: YAML frontmatter with `name`, a single-sentence `description` (160 characters at most, no CLI syntax), and `model` and `effort` matching `server/utils/team/seats.ts` (or `server/utils/ticket/qa.ts` for `qa`), followed by six H2 sections in this exact order: `## Mission`, `## Boundaries`, `## Workflow`, `## Proof & reports`, `## Commands`, and `## Hard rules`. `## Boundaries` and `## Commands` are tables; `## Workflow` groups atomic bullets (35 words at most) under `###` trigger headings; `## Hard rules` is a numbered list of non-negotiables. Keep platform mechanics in `rules/sidecar.md` and voice in the personality layer, so each role file holds only what that seat owns, decides, proves, and runs.

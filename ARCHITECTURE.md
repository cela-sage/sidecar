# Architecture

Where to start reading the sidecar. The README says how to install and use it, and this file says how it is built. Every path here is relative to the repo root.

## The processes

```mermaid
flowchart LR
  subgraph cc["Claude Code session"]
    MOD["the mod<br/>hooks/register.tsx"]
  end
  CLI["CLI<br/>bin/sidecar, cli/main.ts"]
  SRV["Nitro server<br/>server/, port 4747"]
  DB[("~/.claude/sidecar/sidecar.db")]
  FS[("files under ~/.claude")]
  APP["Nuxt app, client only<br/>app/"]
  SHELL["Electron shell<br/>desktop/src/main.ts"]
  PAGE["page agent in a webview<br/>lib/web/page/agent.ts"]

  SHELL -- "spawns, or asks launchd" --> SRV
  SHELL -- "BrowserWindow loads /" --> APP
  APP -- "window.sidecarShell, IPC" --> SHELL
  APP -- "$fetch /api, SSE /api/events/stream" --> SRV
  APP -- "webview send and ipc-message" --> PAGE
  cc -- "an agent runs sidecar in Bash" --> CLI
  MOD -- "forwards heard and review" --> CLI
  CLI -- "POST /api/cli/*" --> SRV
  MOD -- "POST /api/sessions/key/*, /api/follow" --> SRV
  SRV -- "unix socket inbox, deliver()" --> cc
  SRV --> DB
  cc -- "transcripts, registry, jobs" --> FS
  SRV -- "fs.watch and reads" --> FS
```

**The Electron shell** (`desktop/src/main.ts`) is the only way the app runs. On ready it installs the LaunchAgent on first run (`desktop/src/first-run.ts`), starts the server through launchd or spawns `.output/server/index.mjs` with its own binary as Node (`startServer`, `spawnServer`), imports Chrome cookies into the `persist:sidecar` partition once (`desktop/src/cookies.ts`), and opens one window on `http://sidecar.localhost:4747/`. `desktop/src/preload-ui.ts` gives the app `window.sidecarShell` (popups, folder and image pickers, the traffic lights). `desktop/src/preload-webview.ts` is forced onto every `<webview>` and injects the page agent. A quit asks about online agents through `GET /api/sessions/stop-all`, with the phases in `shared/utils/quit.ts`.

**The server** is the Nitro half of the Nuxt app (`nuxt.config.ts`, `ssr: false`). Routes are `server/api`, two raw routes are `server/routes` (`/artifact/<slug>`, `/uploads/...`), logic is `server/utils`, and long-lived watchers start in `server/plugins` (the transcript watcher, the turn bus, the artifact list watcher, the team board sweep). `server/middleware/cors.ts` and `host.ts` let only the sidecar's own hosts in. It is the only process that opens the database.

**The app** is the Vue SPA in `app/`, entered at `app/app.vue` with the layout `app/layouts/default.vue` and the pages `app/pages/index.vue` and `app/pages/c/[key]/`. Shared state is Pinia stores in `app/stores`, defined through the local `defineStore` module in `app/utils/define-store/`. Components from `@cela/design` are imported by name where they are used, and the Design section of `CLAUDE.md` says what the app adds on top.

**The CLI** is `bin/sidecar`, a shell script that runs `cli/main.ts` under the app's own binary with `ELECTRON_RUN_AS_NODE=1`, or under `node` when no app is installed. `cli/main.ts` maps each verb to a module in `cli/verbs`, and every verb talks to the server through `ServerCall.post` in `cli/client.ts`, which waits up to 30 s for a server that is down or older and kicks launchd while it waits.

**The mod** is a Claude Code hooks module, `hooks/register.tsx`, loaded through `hooks/hooks.json` with the repo root as the plugin (`.claude-plugin/plugin.json`). It reports each session to the server over HTTP, unwraps what the server delivers (`hooks/delivery.ts`), races AskUserQuestion and permission dialogs against the app (`hooks/asks.ts`, `hooks/question.ts`, `hooks/permission.ts`) and forwards `heard` and `review` events to the CLI (`hooks/forward.ts`), which asks `sidecar claude plugin config` which events it takes. `hooks.json` also runs `hooks/rule.sh`, which adds `rules/sidecar.md` to each session, and `sidecar claude plugin layer project|domain|team`, which adds the rules on the conversation's path.

**The page agent** is `lib/web/page/agent.ts`, which `desktop/build.ts` bundles into `desktop/src/generated/agent.ts`, a file only the build writes and `desktop/.gitignore` keeps out of git, and the preload injects it into the real page's world. It indexes blocks, selections and links (`lib/web/page/blocks.ts`) and posts `AgentMessage`s up through the preload to `app/components/web/frame.vue`, which answers with `SidecarMessage`s. The protocol is `lib/web/page/protocol.ts`. `lib/web/page/framed.ts` is a second script the server puts first in a sandboxed page framed in the chat (`server/utils/framed-page.ts`).

## Where state lives

The sidecar's own files are under `~/.claude/sidecar`, which is `Sidecar.home()` in `lib/sidecar/paths.ts`, and `CLAUDE_CONFIG_DIR` moves the whole `~/.claude`.

| Where                                                                 | What                                                                                                                                           | Owned by                                                                                                                                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sidecar.db` table `events`                                           | the event log: one row per topic, key and payload, pushed to every window                                                                      | `server/db/events.ts` `publish`, `read`, `subscribe`                                                                                                                                      |
| `sidecar.db` table `documents`                                        | one JSON value per kind and key: web records, comments, notices, faces, seats, persons, usage, run configs and more                            | `server/db/documents.ts` `Documents`                                                                                                                                                      |
| `sidecar.db` table `entries`                                          | append-only streams: `channel:<slug>`, a workstream's history, conversation moves, `person:<id>` for each person's history                     | `server/db/streams.ts` `Streams`                                                                                                                                                          |
| `sidecar.db` table `search_docs`                                      | the search index, with a sqlite-vec table its migration creates                                                                                | `server/utils/search/store.ts`                                                                                                                                                            |
| `config.json`                                                         | settings you edit by hand, read without the server                                                                                             | `lib/sidecar/config.ts` `SidecarConfig`                                                                                                                                                   |
| `artifacts/`                                                          | pages, notebooks and workstream `.md` files with their stamp                                                                                   | `lib/sidecar/paths.ts` `Sidecar.artifacts()`, `lib/sidecar/stamp.ts`                                                                                                                      |
| `projects/<project>/.../rule.md`                                      | the rules a project, domain or team loads                                                                                                      | `lib/sidecar/rules.ts` `RuleStore`                                                                                                                                                        |
| `conversations/<key>`                                                 | an empty marker per conversation, so an ended one still lists                                                                                  | `server/utils/sessions/index.ts` `seenKeys`                                                                                                                                               |
| `versions/<key>/tree`                                                 | a git repo per conversation holding each file version                                                                                          | `server/utils/sessions/versions.ts`, which runs `server/scripts/versions.ts` as a child process                                                                                           |
| `review/<session id>/`                                                | the review ledger: originals before Claude's first edit, blobs by hash                                                                         | `server/utils/review/ledger.ts`                                                                                                                                                           |
| `uploads/`, `rollbacks/`, `trash/`, `models/`, `python/`, `imported/` | pasted files, discarded git text, removed workstreams, the embedding model, the notebook venv, old JSON stores already moved into the database | `server/utils/uploads.ts`, `server/utils/git/rolled.ts`, `server/utils/tasks/trash.ts`, `server/utils/search/embedder.ts`, `server/utils/notebooks/python.ts`, `server/db/import-json.ts` |

The schema is `server/db/schema.ts`, and `server/db/index.ts` opens the file in WAL mode, runs `server/db/migrations` and imports old JSON stores on first open.

Claude Code's own files are read, and a few are written:

| Where                                  | What                                                                                                                | Read by                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `~/.claude/sessions/<pid>.json`        | the registry of live processes, with each one's inbox socket                                                        | `server/utils/sessions/registry.ts` `liveEntries`                          |
| `~/.claude/projects/<slug>/<id>.jsonl` | transcripts, watched by `server/plugins/transcripts.ts`, whose watch keeps `transcriptIndex` current after one walk | `server/utils/sessions/transcripts.ts`                                     |
| `~/.claude/jobs/<id>/state.json`       | background jobs and their names                                                                                     | `server/utils/sessions/jobs.ts`                                            |
| `~/.claude/artifacts/session-<key>`    | the pages each conversation wrote                                                                                   | `lib/sidecar/lists.ts` `ArtifactLists`                                     |
| `~/.claude/tasks/<session>/`           | each conversation's task board                                                                                      | `server/utils/sessions/board.ts`                                           |
| `~/.claude/settings.json`              | permission rules and the default model                                                                              | `server/utils/sessions/rules.ts`, `server/utils/sessions/default-model.ts` |

A conversation is known by its key, the first 8 hex of its session id (`keyOf` in `server/utils/sessions/paths.ts`).

## The kind folders

### server/utils

| Domain               | What it is for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Open first                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `sessions/`          | everything about one Claude Code conversation, 69 files, grouped below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `sessions/index.ts`             |
| `tasks/`             | the workstream lane: state, escalate, judge, decide, domains, teams, hires, history, trash                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `tasks/lane.ts`                 |
| `channels/`          | a workstream's channel: posts, reactions, members, guests, mentions that wake a conversation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `channels/index.ts`             |
| `git/`               | every git command the server runs: status, stage, commit, land, log, branches, worktrees                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `git/index.ts`                  |
| `review/`            | the review ledger of Claude's edits, and `follow.ts`, which points the app at a conversation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `review/keep/index.ts`          |
| `desk/`              | the asks waiting on you, and handing a workstream to a lead                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `desk/index.ts`                 |
| `brief/`             | a card per project, its own only for a Chief of Staff: purpose, waits, decisions, channel digest                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `brief/index.ts`                |
| `project-proposals/` | New project: read the folders, propose domains and teams, onboard                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `project-proposals/index.ts`    |
| `rules/`             | a project's, domain's or team's rule: read, draft, ask                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `rules/index.ts`                |
| `search/`            | the semantic index of agents, channels, posts and DMs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `search/index.ts`               |
| `markdown/`          | `.md` to HTML with diagrams, the workstream page and edit proposals                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `markdown/index.ts`             |
| `edits/`             | ⌘⇧K proposals written into a page as `del` and `ins`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `edits/index.ts`                |
| `comments/`          | the threads of a `.md`, kept in the database                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `comments/threads.ts`           |
| `notebooks/`         | `.ipynb` rendering and a Jupyter kernel in a venv                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `notebooks/index.ts`            |
| `web/`               | Web artifact records, page heads, site icons, link previews                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `web/records.ts`                |
| `models/`            | the fast model and the agent runner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `models/index.ts`               |
| `personality/`       | an agent's voice drafted at spawn from a trait mix, held by key until the agent layer reads it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `personality/index.ts`          |
| `notices/`           | what waits on you: read, done, hidden                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `notices/index.ts`              |
| `shell/`             | `!` commands run from the chat, their screen and ledger                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `shell/runs.ts`                 |
| `runs/`              | run configurations and a failing run's output                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `runs/configs.ts`               |
| `claude/`            | the installed Claude Code version, its update and restart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `claude/update.ts`              |
| `dock/`, `tree/`     | the terminal dock's tabs, and a folder listing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `dock/tabs.ts`, `tree/index.ts` |
| loose files          | `artifacts.ts` lists, reads and writes pages, `threads.ts` keeps the threads inside a page's `rv:seed` block, `resolve.ts` turns a slug into a path, `commands.ts` backs `sidecar comments` and `sidecar open --artifact`, `own-page.ts` tells the page's request from an agent's, `framed-page.ts` puts the framed script into a sandboxed page, `owner.ts` is the Touch ID gate, `projects.ts` re-exports `Projects` from `lib/` so Nitro auto-imports it, `tracked.ts` keeps local files a link opened, `watched.ts` emits file changes, `uploads.ts`, `media.ts`, `terminal.ts`, `account.ts`, `project-edit.ts`, `project-scan.ts`, `listeners.ts` | `artifacts.ts`                  |

Inside `sessions/`:

| Group                 | Files                                                                                                                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| finding conversations | `index.ts` (`liveSessions`), `registry.ts`, `jobs.ts`, `transcripts.ts`, `paths.ts`, `presence.ts`, `moves.ts`, `follows.ts`, `slug.ts`, `identity.ts`, `faces.ts`, `people.ts`, `title.ts`, `roles.ts`         |
| reaching one          | `inbox.ts` (`deliver`, `sendToInbox`), `relay.ts`, `relay-cli.ts`, `wake.ts`, `holds.ts`, `commands.ts`, `speaker.ts`                                                                                           |
| its turn and chat     | `conversation.ts`, `busy.ts`, `turn-state.ts`, `calls.ts`, `receipts.ts`, `worked.ts`, `summary.ts`, `compaction.ts`, `questions.ts`, `asked.ts`, `blocked.ts`, `stopped.ts`, `goal.ts`, `idle.ts`, `agents.ts` |
| starting and stopping | `spawn.ts`, `spawns.ts`, `chief-of-staff.ts`, `lifecycle.ts`, `removal.ts`, `stop-all.ts`, `resumable.ts`, `background.ts`                                                                                      |
| seats and boards      | `seating.ts`, `seats.ts`, `team-boards.ts`, `board.ts`, `board-marks.ts`, `free-work.ts`, `seat-file.ts`                                                                                                        |
| its configuration     | `config.ts`, `settings-file.ts`, `rules.ts`, `mcp.ts`, `plugins.ts`, `hooks.ts`, `default-model.ts`, `usage.ts`, `prices.ts`, `logins.ts`                                                                       |
| its files             | `files.ts`, `versions.ts`, `store.ts`, `artifact-lists.ts`, `links.ts`, `sent-images.ts`, `mentioned.ts`, `seen.ts`, `feedback.ts`, `ask-claude/blank.ts`                                                       |

### server/api

| Route folder                                                                                         | What it serves                                                                                                          | Open first                       |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `sessions/[key]/`                                                                                    | one conversation, 104 routes: message, command, stream, conversation, git, files, review, shell, rules, versions, usage | `sessions/[key]/message.post.ts` |
| `sessions.get.ts`, `sessions/*.ts`                                                                   | the list, busy and unseen keys, stop all, the slug-routed message                                                       | `sessions.get.ts`                |
| `cli/`                                                                                               | one route per CLI verb: channel, lane, board, domain, relay, run, rule, stamp, comments, review                         | `cli/channel/post.post.ts`       |
| `tasks/[slug]/`                                                                                      | a workstream from the app: channel, react, decide, history, lead, offline, kill, resume                                 | `tasks/[slug]/channel.post.ts`   |
| `artifacts/`                                                                                         | the catalogue and one page: raw, source, render, edit, review threads, stream                                           | `artifacts/index.get.ts`         |
| `web/`                                                                                               | open, rename, remove a Web artifact, icons and link previews                                                            | `web/index.post.ts`              |
| `events/`, `follow/`                                                                                 | the event stream, and the stream that points the app at a conversation                                                  | `events/stream.get.ts`           |
| `projects/`                                                                                          | projects, their rules, onboarding and proposals                                                                         | `projects/index.get.ts`          |
| `dock/`, `attach/`, `runs/`                                                                          | terminal tabs, `sidecar terminal`, run configurations                                                                   | `dock/index.get.ts`              |
| `questions/`, `blocked/`, `stopped/`, `notices/`                                                     | open questions, blocked tool calls, stopped turns, the asks                                                             | `questions/index.get.ts`         |
| `notebooks/`, `files/`, `search/`, `models/`, `claude/`, `logins/`, `account/`, `channels/`, `desk/` | one surface each                                                                                                        | the `index` route in each        |
| loose routes                                                                                         | `assistant`, `brief`, `boards`, `spawn`, `uploads`, `usage`, `diagram`, `feedback`, `owner`, `search`                   | `assistant.post.ts`              |

### app/components

One folder per surface, plus `prose.vue` and 15 `prose-*.vue` at the root, where `prose.vue` maps each Comark Markdown node to its component.

| Folder                                                                                           | What it draws                                                                         | Open first                            |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------- |
| `conversation/`                                                                                  | the chat: turns, tools, the command sheets under `sheet/`, the turn bar under `turn/` | `conversation/view.vue`               |
| `org/`                                                                                           | the tree of projects, domains, teams and conversations                                | `org/tree.vue`                        |
| `channel/`                                                                                       | a workstream's channel, threads, members and board                                    | `channel/messages.vue`                |
| `task/`                                                                                          | a workstream's document, rail, history and message box                                | `task/front.vue`                      |
| `artifact/`, `artifacts/`                                                                        | one open page with its threads and versions, and the catalogue                        | `artifact/sheet.vue`                  |
| `web/`                                                                                           | a Web artifact: the `<webview>` and its popups                                        | `web/frame.vue`                       |
| `composer/`                                                                                      | the prompt, its pieces, mentions and attachments                                      | `composer/input.vue`                  |
| `chrome/`                                                                                        | the window frame: title bar, nav, comment mode, toasts                                | `chrome/bar.vue`                      |
| `door/`                                                                                          | the Chief of Staff's door at the bottom right                                         | `door/thread.vue`                     |
| `review/`                                                                                        | the review ledger and the Git tab under `git/`                                        | `review/view.vue`                     |
| `project/`                                                                                       | a project's settings, rules and the New project flow under `step/`                    | `project/flow.vue`                    |
| `notice/`, `question/`, `side-question/`                                                         | an ask's card, an AskUserQuestion, a side question card                               | `notice/stack.vue`                    |
| `dock/`, `run/`, `preview/`, `history/`, `files/`, `file/`, `search/`, `notebook/`, `listening/` | one surface each                                                                      | the folder's `view.vue` or first file |
| `comment/`, `face/`, `claude/`, `diff/`, `pane/`, `usage/`                                       | one or two pieces each                                                                | the one file                          |

### app/stores

Each file is one Pinia store named after it, so `git-log.ts` exports `$gitLog`. The domains:

| Domain                    | Stores                                                                                                      | Open first       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------- |
| sending to a conversation | `prompt`, `notes`, `command-forms`, `command-screen`, `side-question`, `shell`, `terminal`                  | `prompt.ts`      |
| a conversation's state    | `turn`, `busy`, `presence`, `seen`, `stopped`, `blocked`, `questions`, `usage`, `models`, `rules`, `claude` | `turn.ts`        |
| workstreams and the tree  | `task`, `channel`, `desk`, `boards`, `raised`, `offline`, `org-order`, `door`                               | `task.ts`        |
| git                       | `git`, `git-log`, `git-branches`, `git-trees`                                                               | `git.ts`         |
| pages                     | `artifact`, `web`, `preview`, `preview-overlay`, `find`                                                     | `web.ts`         |
| the window                | `layout`, `nav`, `dock`, `follow`, `notices`, `notice-stack`, `conversation-menu`, `file-menu`              | `nav.ts`         |
| projects and accounts     | `new-project`, `project-flow`, `runs`, `search`, `account`, `logins`                                        | `new-project.ts` |

### app/composables

46 files flat, plus `chrome/`. `useSidecar.ts` holds the session list, the catalogue and the conversation in front, and `useEvents.ts` is the one event stream. `useChrome.ts` gathers the window chrome, with comment mode in `chrome/comment.ts`. The rest by domain: the tree (`useOrgTree`, `useOrgFolds`, `useBoardFold`), the chat (`useConversation`, `useChatDetail`, `useScrollAnchor`, `useSlashMenu`, `useSidecarCommand`, `useTray`, `useAttached`), pages (`useWebAgent`, `useWebviewShell`, `useBrowserFrame`, `useBrowserKeys`, `useFrameFind`, `useArtifactAddress`, `useArtifactChanges`, `useReadVersions`, `useCommentPick`, `useLinks`, `useNotebook`), files and review (`useFiles`, `useFileTree`, `useHistory`, `useReview`, `useHighlightedRows`), workstreams (`useTaskDecide`, `useTaskNotices`), the dock and shell (`useDockFollow`, `useShellGate`, `useScreen`), and the rest of the window (`useTheme`, `usePaneWidth`, `useSheetFullscreen`, `useHoverCard`, `useFaceShown`, `seen-once`).

### app/utils

85 files flat, auto-imported. By prefix:

| Domain               | Files                                                                                                                                                                                                                 | Open first               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| the tree             | `org.ts` with `org/tree.ts`, `org/conversation.ts`, `org/types.ts`, plus `tasks.ts`, `order.ts`, `tint.ts`, `agent-icons.ts`                                                                                          | `org.ts`                 |
| the chat             | `turns.ts`, `conversation-turn.ts`, `conversation-blocks.ts`, `tool-rows.ts`, `tool-group.ts`, `transcript.ts`, `timeline.ts`, `turn-board.ts`, `turn-figures.ts`, `doing.ts`, `receipt.ts`, `stream.ts`              | `turns.ts`               |
| channels             | `channel-view.ts`, `channel-members.ts`, `channel-cast.ts`, `channel-link.ts`, `channel-picker.ts`, `channel-refs.ts`, `channel-artifacts.ts`                                                                         | `channel-view.ts`        |
| references in text   | `file-refs.ts`, `media-refs.ts`, `mention-refs.ts`, `conversation-refs.ts`, `mentions.ts`, `anchors.ts`, `paragraphs.ts`, `prose-keys.ts`, `prose-tree.ts`                                                            | `file-refs.ts`           |
| framed pages         | `page-frame.ts`, `visual-frame.ts`, `picture-view.ts`, `preview.ts`, `page-find.ts`, `web.ts`, `artifacts.ts`                                                                                                         | `page-frame.ts`          |
| a session's settings | `session-config.ts`, `session-modes.ts`, `session-rules.ts`, `suggested-command.ts`                                                                                                                                   | `session-config.ts`      |
| the shell and dock   | `shell.ts`, `shell-block.ts`, `shell-shown.ts`, `shell-terminals.ts`, `terminal-page.ts`, `dock-follow.ts`, `runs.ts`                                                                                                 | `shell.ts`               |
| git and diffs        | `git.ts`, `git-graph.ts`, `diff.ts`, `review.ts`, `monaco.ts` with `monaco/`                                                                                                                                          | `git.ts`                 |
| notices              | `notice-cards.ts`, `notice-geometry.ts`, `door-turns.ts`                                                                                                                                                              | `notice-cards.ts`        |
| small helpers        | `label.ts`, `number-word.ts`, `emoji-groups.ts`, `fail.ts`, `tokens.ts`, `usage.ts`, `sheet-time.ts`, `nav.ts`, `tree.ts`, `search-rows.ts`, `spawn-where.ts`, `project-drafts.ts`, `attachments.ts`, `ask-claude.ts` | none                     |
| build                | `define-store/`, the Nuxt module behind `$store`                                                                                                                                                                      | `define-store/module.ts` |

### shared

Code both the server and the app import. `shared/types/` holds the wire types, one file per domain: account, artifact, ask-claude, assistant, background, blocked, brief, channel, claude, command, config, conversation, desk, diagram, dock, events, feedback, files, git, history, hooks, mcp, models, notebook, notices, plugins, project-proposal, question, receipts, relay, resumable, review, rules, runs, search, session, shell, spawn, stopped, task, tree, turn, usage, versions, web. `shared/types/events.ts` is the one to open first, because `Topics` names every event. `shared/utils/` holds 40 logic modules both sides run. Open `seated.ts` first, the questions every reader asks of a conversation's seat: whether it works on a workstream, the domain it sits on, and whether it is a QA agent. The rest: attached-files, blocked-words, board-note, boards, busy (turn edges), channel-note, claude-version, emoji, faults, file-kind, handles, highlight, history, lines, model-ids, notices, own-host, owner-asks, parts, pasted-images, plain, project-folders, question, quit, rule-syntax, seated, session-models (the effort levels and which model lacks one), sessions, shell-row, signed-relay, slash-command, trail, uploaded-files, workstream, zoom.

### lib

Code the server, the CLI, the mod and the shell all import, with no Nuxt in it.

| Domain      | What it is for                                                                                                                                                                                                                                                                                                                                     | Open first          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `sidecar/`  | paths, config, projects and their purpose, the workstream stamp and the lane's reply types (`lane.ts`), the rule store and its layers, each conversation's page list (`lists.ts`), a `.md`'s comment seed, launchd, the app's bundle id, the lock, the server address, running as Node, the refusal error, and the CSS pages share under `assets/` | `sidecar/paths.ts`  |
| `web/`      | the page agent and its protocol, and parsing an address                                                                                                                                                                                                                                                                                            | `web/page/agent.ts` |
| `browser/`  | headless Chrome over CDP, for `sidecar check`                                                                                                                                                                                                                                                                                                      | `browser/chrome.ts` |
| `host/`     | the Claude Code binary, its env and the current session id                                                                                                                                                                                                                                                                                         | `host/claude.ts`    |
| loose files | `files.ts` (safe reads, `writeAtomic`), `json.ts` (`Json`, parsing JSON text through a schema), `text.ts` (`errorText`, `isObject`), `pty.ts`                                                                                                                                                                                                      | `files.ts`          |

### cli

`cli/main.ts` maps verbs to `cli/verbs/<verb>.ts`, and `cli/verbs/task/` holds `sidecar task`, split into `lane.ts`, `channel.ts` and `board.ts`. `cli/claude/plugin.ts` is the lane the mod forwards into. Open `cli/client.ts` first, because every verb goes through `ServerCall`.

### hooks

`hooks/register.tsx` wires every domain: `delivery.ts` unwraps what the server sends, `relay.ts` and `control.ts` parse it, `asks.ts`, `question.ts`, `permission.ts`, `door.ts` and `always-allow.ts` race dialogs against the app, `answers.ts` answers the commands the sidecar prints itself, `pick.ts` and `effort.ts` keep a `/model` or `/effort` pick to one session, `tell.ts` is the one POST to the server, `review/hooks.tsx` forwards each edit to the review ledger, `turns.ts`, `running.ts` and `subagents.ts` report turns, `report-usage.ts` and `usage.ts` report usage, `login.ts` reruns a message after a login, `shell.ts` and `sheets.ts` run `!` commands and MCP actions, and `forward.ts` hands events to the CLI. Open `register.tsx` first.

### Outside the kinds

`desktop/` is the Electron package, `tools/` holds the dev scripts behind `pnpm server:*`, `pnpm app:install` and the build's rule size check, `native/owner-check.swift` is the Touch ID helper `nuxt build` compiles, `agents/` holds the role definitions the plugin ships, `rules/sidecar.md` is what every session is told, and `types/index.d.ts` types the mod's turn reports.

## Names

A path says what a file holds before anyone opens it, so it reads kind, domain, thing, as in `server/utils/conversation/turn/receipts.ts`. Every file's target path is in the target tree, `~/.claude/sidecar/artifacts/sidecar-target-tree.md`, and each domain pass moves its files there. `pnpm check:structure` counts the misses of the first five rules.

1. A shared first word is a folder, and a file never repeats its folder's word, so `app/stores/git-log.ts` becomes `app/stores/git/log.ts`.
2. A file never sits beside a folder of its own word. A domain with one file in a kind is `<domain>.ts`, and a domain with more is a folder.
3. A folder inside a domain holds at most 15 files. A kind root such as `app/utils` holds one entry per domain, so it has no limit.
4. `index.ts` is a domain's surface. It lists what the domain exports and holds no logic.
5. A domain goes one group deep, as in `conversation/turn/`.
6. One word per domain, singular, the same in every kind folder, taken from the list below. A new domain adds its row here first.
7. A file is named for the thing it holds, a noun the product uses, in kebab-case. `useScrollAnchor.ts` becomes `conversation/scroll-anchor.ts` and still exports `useScrollAnchor`.
8. `shared` is code the browser also runs, and every wire type lives in `shared/types`. `lib` is Node code with no Nuxt in it. No folder is named after the product.
9. A URL under `server/api` and a CLI verb keep their words, because running agents and old hooks call them. `/api/sessions` stands for `conversation`, and `/api/tasks` and `sidecar task` stand for `workstream`.

A component's tag comes from its path, with a repeated word dropped, so `channel/post/bar.vue` is `<ChannelPostBar>`, the same as `channel/post-bar.vue`. A composable keeps its export and a store its variable, which is its id. `app/components/prose/` is taken, because `@comark/nuxt` registers it as global components with no prefix. Nitro auto-imports all of `server/utils`, but composables, `app/utils`, stores and `shared` reach only their top level. So a folder there auto-imports through its `index.ts` once `nuxt.config.ts` has `*/index.ts` in `imports.dirs` and in `nitro.imports.dirs`, and nested stores need `pinia.storesDirs`.

| Word            | What it is                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| `account`       | the Claude account, its logins and its plan                                                                     |
| `artifact`      | a page or notebook in the artifacts folder, the catalogue, and each conversation's list of pages                |
| `attachment`    | a file pasted, attached or uploaded with a message                                                              |
| `board`         | a conversation's task board and its marks, where `task` is one item on it                                       |
| `brief`         | a card per project, its own only for a Chief of Staff                                                           |
| `channel`       | a workstream's channel: posts, reactions, members, guests and who a mention reaches                             |
| `chrome`        | the window frame: title bar, nav, toasts, theme                                                                 |
| `claude`        | the installed Claude Code: its binary, version, update and restart                                              |
| `command`       | a slash command and its sheet, in the app, the server and the mod                                               |
| `comment`       | the threads on a page                                                                                           |
| `composer`      | the prompt box, its pieces and its mentions                                                                     |
| `config`        | `config.json`, the settings edited by hand                                                                      |
| `conversation`  | one Claude Code conversation as the app shows it, in the groups `list`, `reach`, `turn`, `process` and `config` |
| `desk`          | the asks waiting on you, and handing a workstream to a lead                                                     |
| `desktop`       | the Electron shell as the app and `lib` see it: `window.sidecarShell` and the bundle id                         |
| `diff`          | two texts side by side and their hunks                                                                          |
| `dock`          | the terminal dock and its tabs                                                                                  |
| `door`          | the Chief of Staff's panel                                                                                      |
| `edit`          | a ⌘⇧K proposal written into a page                                                                              |
| `editor`        | the code editor in Files, Monaco today, and the block editor's blocks and its patch save                        |
| `emoji`         | emoji and their groups                                                                                          |
| `event`         | the event log and the streams that carry it                                                                     |
| `face`          | the view a conversation shows: chat, files, git or review                                                       |
| `file`          | a file on disk as the app shows it: the tree, the editor, the files a conversation touched                      |
| `follow`        | pointing the app at a conversation                                                                              |
| `frame`         | a page drawn inside the app: in the chat, the reader or a preview                                               |
| `git`           | the Git tab and every git command                                                                               |
| `link`          | a link a conversation printed, and the local files a link opened                                                |
| `markdown`      | Markdown rendered: a `.md` page on the server, a message in the app, and the registry of Ink components in it   |
| `model`         | the model and effort a conversation runs on, and the fast model the server asks                                 |
| `notebook`      | a `.ipynb` and its Jupyter kernel                                                                               |
| `notice`        | the asks' cards                                                                                                 |
| `org`           | the tree of projects, domains, teams, workstreams and conversations                                             |
| `owner`         | the Touch ID gate and the asks only the owner answers                                                           |
| `personality`   | an agent's voice: the trait mix, the drafter at spawn and the drafts held until they land                       |
| `permission`    | a tool call waiting on a yes, and the allow and deny rules in `settings.json`                                   |
| `preview`       | the overlay that shows a page or a picture large                                                                |
| `press`         | a card in a reply you press: ask, question, route ask, ticket action, who may write it, what it did             |
| `project`       | a project, its folders, purpose and domains, and New project                                                    |
| `question`      | an AskUserQuestion: the app's answer and the mod's long-poll                                                    |
| `quick-prompt`  | the ⌘K panel that hands Chief of Staff one line from any screen                                                 |
| `review`        | the ledger of Claude's edits                                                                                    |
| `rule`          | the `rule.md` a project, domain or team loads                                                                   |
| `run`           | a run configuration and its output                                                                              |
| `search`        | the semantic index                                                                                              |
| `server`        | the sidecar server as a process: its address, launchd, the lock, running as Node                                |
| `shell`         | a `!` command run from the chat                                                                                 |
| `side-question` | a blank Claude asked beside a comment                                                                           |
| `team`          | a permanent workstream in a domain: its seats, hires, raises and board sweep                                    |
| `terminal`      | a pty and its screen                                                                                            |
| `text`          | words and numbers formatted for the reader                                                                      |
| `ticket`        | a temporary workstream on a project as its board shows it: label, testers, review, chat, subtasks and blocks    |
| `title`         | the conversation title grammar the tree and the channels read                                                   |
| `usage`         | a conversation's context and cost, and the plan's limits                                                        |
| `version`       | each version of a file a conversation wrote, and restoring one                                                  |
| `web`           | a Web artifact, a real page in a `<webview>`                                                                    |
| `workstream`    | a workstream and its lane: state, escalate, history, spinoff, trash                                             |

`conversation` replaces `sessions` and `session`, which stays only for Claude Code's own session id. `workstream` replaces `task` and `lane`, and `task` stays only for an item on a board. `comment` replaces `threads` and `review` where it meant comments, `git` leaves `review/git`, `follows` across a /clear is `move` inside `conversation`, and the mod's question long-poll is `question`, never `door`.

## Five walks through the code

**1. A message Marco sends from the app reaching a conversation.**

1. `app/components/composer/input.vue` emits `send`, and `app/components/conversation/prompt.vue` calls `send` on `$prompt` in `app/stores/prompt.ts`, which composes the draft and calls `deliver(key, "message", { text })`.
2. That posts to `server/api/sessions/[key]/message.post.ts`, which calls `deliver` in `server/utils/sessions/inbox.ts` and, for a workstream's conversation, `TaskLane.heard` so the message lands in its history.
3. `deliver` finds the process in the registry (`entryOf`), wakes it when it is offline (`server/utils/sessions/wake.ts`), waits until its mod has reported (`modHeard`) and for any hold (`Holds.until`), then `sendToInbox` writes an auth line and a user line to the process's `messagingSocketPath`, wrapped by `marked` in `server/utils/sessions/relay.ts`.
4. In Claude Code, `hooks/delivery.ts` takes it at `session.receive`: `Relay.unwrap` drops the marker, a control such as stop or a command runs in the mod, and anything else goes on as the user's words after telling the server it `landed`. The two `session.append` handlers take Claude Code's peer frame off the stored row.
5. Back in `sendToInbox`, `verdictOf` waits for the `message.landed` event and the transcript's enqueue record, so a message Claude Code dropped as a repeat comes back as `dropped-as-repeat` and the prompt keeps the words.

**2. An agent's `sidecar task <slug> post` reaching a channel and the page.**

1. `cli/main.ts` runs `TaskCommand` in `cli/verbs/task/index.ts`, which hands `post` to `cli/verbs/task/channel.ts`, whose `ask` calls `ServerCall.onTask` with the path `/api/cli/channel/post`, the slug and the caller's session id.
2. `server/api/cli/channel/post.post.ts` validates the body and calls `ChannelCli.post` in `server/utils/channels/cli.ts`, which opens the workstream file and the author, then `Channels.post` in `server/utils/channels/index.ts`.
3. `Channels.post` resolves mentions with `Reach.aim` (`server/utils/channels/reach.ts`), appends the post with `ChannelStore.append` to the `channel:<slug>` stream (`server/utils/channels/store.ts`), sends each mentioned conversation a note through `deliver`, and appends a `reach` entry with who was notified, missed or asleep.
4. `ChannelSync.changed` in `server/utils/channels/sync.ts` publishes `channel.changed`, and an `@boss` post also publishes `channel.raised`, through `publish` in `server/db/events.ts`.
5. `server/api/events/stream.get.ts` pushes the row to every window, `useEvents` in `app/composables/useEvents.ts` hands it to the `heard` handler in `app/stores/channel.ts`, which reads `/api/tasks/<slug>/channel` again for `app/components/channel/messages.vue`.

**3. A comment on an artifact going back to its author.** Two real flows exist, and neither looks the author up from the page's own stamp.

1. In the app, comment mode's `take` in `app/composables/chrome/comment.ts` puts the pick in the prompt as a piece with `$prompt().attach`, and `$prompt().send` saves its thread through `usePickThreads` with `POST /api/artifacts/<slug>/review`, with the words he sent, before the message goes.
2. `server/api/artifacts/[slug]/review.post.ts` reads the page and writes the thread through `applyReviewChange`, `applyStoredReview` or `applyWebReview` in `server/utils/threads.ts`, which keeps it in the page's `rv:seed` block, the database or the web record.
3. The prompt's Send posts the message, which names each saved thread, to `/api/sessions/<key>/message` for the conversation in front, and from there it is walk 1. On a workstream's document, `app/components/task/front.vue` picks the conversation instead: the stamp's `lead`, else the oldest Individual Contributor.
4. Outside the app, the review layer the Mode plugin puts in a page posts to `POST /api/sessions/message` with the slug. `server/api/sessions/message.post.ts` finds every conversation whose list holds that slug (`keysWithArtifacts`, `artifactsOf`), picks the live one updated last, and calls `sendToInbox` directly.

**4. A conversation appearing in the tree with its role and its team.**

1. Claude Code writes the registry file and the transcript, and the title arrives as a `custom-title` row: `sidecar title` (`cli/verbs/title.ts`) or a rename calls `PATCH /api/sessions/<key>`, and `retitle` in `server/utils/sessions/title.ts` appends that row and renames the job.
2. `useSidecar` in `app/composables/useSidecar.ts` polls `GET /api/sessions` with `scope=live` and pulls the full list once, and `server/api/sessions.get.ts` calls `liveSessions` in `server/utils/sessions/index.ts`.
3. `liveSessions` joins the registry, the jobs, the transcript index, the conversation markers, each conversation's pages and its seat from `Seating.all` by key, and `build` takes the name from the transcript's custom title while it runs.
4. `useOrgTree` in `app/composables/useOrgTree.ts` feeds sessions, the catalogue and projects to `Org.treeOf`, which is `treeOf` in `app/utils/org/tree.ts`.
5. `treeOf` places each conversation by its seat and never reads its title: `EA` goes to `assistants`, a `DL` or `SL` sits on the domain its seat names, an `AL` or `IC` under the team its seat names, and a conversation with no role under the project its seat names or whose folder holds it. A workstream's domain comes from its stamp in the catalogue (`Tasks.withDomains`).
6. `app/components/org/tree.vue` draws the result, and `app/components/org/row.vue` draws each conversation.

**5. A page opening as a Web artifact.**

1. From an agent, `sidecar open --artifact <url>` runs `slugOf` in `cli/verbs/open.ts`, which posts to `/api/cli/artifact`, and `Commands.artifact` in `server/utils/commands.ts` calls `openRecord`. From the app, `$web().open` in `app/stores/web.ts` posts to `server/api/web/index.post.ts`, which calls the same `openRecord`.
2. `openRecord` in `server/utils/web/records.ts` reuses a record already on that address or writes a new one under the `web` kind in `documents`, and `ArtifactLists.record` adds its slug to the conversation's list.
3. The CLI then launches the app and points it with `POST /api/follow` (`pointAt` in `server/utils/review/follow.ts`), and the app follows through `/api/follow/stream` in `app/stores/follow.ts`.
4. `app/components/web/frame.vue` renders a `<webview>` on the `persist:sidecar` partition. The shell forces `desktop/src/preload-webview.ts` onto it, which injects `lib/web/page/agent.ts` into the page's own world.
5. The agent posts block, selection and navigation messages up, the preload relays them with `sendToHost`, and `useWebAgent` in `app/composables/useWebAgent.ts` turns them into comment targets, find hits and the page's trail, sending its answers back through `view.send`.

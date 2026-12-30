# Architecture

How Sidecar's parts fit together, for whoever is about to change one. What a file does is in the file, and the guides in `docs/` say how to install and use Sidecar. Every path here is relative to the repo root.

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
  cc -- "hooks/hooks.json runs sidecar hook" --> CLI
  CLI -- "POST /api/cli/*" --> SRV
  MOD -- "POST /api/sessions/key/*, /api/follow, /api/cli/review and /lane/heard" --> SRV
  SRV -- "unix socket inbox, deliver()" --> cc
  SRV --> DB
  cc -- "transcripts, registry, jobs" --> FS
  SRV -- "reads" --> FS
```

- **The Electron shell**, `desktop/src/main.ts`, is the only way the app runs. It starts the server through launchd or as a child on the Node it ships, again when it stops answering (`desktop/src/server/own.ts`), closes it on a quit when nothing needs it (`desktop/src/quit.ts`), opens one window on `http://sidecar.localhost:4747/` and gives the app `window.sidecarShell` (`desktop/src/preload/ui.ts`). It shows the notifications the server decides on (`desktop/src/notices.ts`), replaces itself with the next version (`desktop/src/update.ts`) and puts the page agent into every `<webview>` (`desktop/src/preload/webview.ts`).
- **The server**, `server/`, is the Nitro half of the Nuxt app and the only process that writes the database. Routes are `server/api`, logic is `server/utils`, and what runs for as long as it does starts in `server/plugins`. `server/middleware` lets only Sidecar's own hosts in, and `server/plugins/loopbacks.ts` holds the port on both loopbacks. `server/utils/closing.ts` says what still needs it while the app is closed and ends it once nothing does.
- **The app**, `app/`, is the Vue SPA, with one layout, `app/layouts/default.vue`, and one page, `app/pages/c/[key]/`, which is the Project Lead's chat until an address names a conversation. Shared state is Pinia stores in `app/stores`, defined through `modules/store`.
- **The CLI**, `bin/sidecar`, runs `cli/main.ts`, which maps each verb to a module in `cli/verbs`. Every verb goes through `ServerCall` in `cli/client.ts` with the secret in `~/.claude/sidecar/cli-secret`, which `server/middleware/cli.ts` demands on every `/api/cli` route, along with a seat for a call that comes from a Claude Code session.
- **The mod**, `hooks/register.tsx`, runs inside each Claude Code session, with the repo root as the plugin, and works in the ones that hold a seat (`hooks/agent.ts`). It tells the server what the session does, takes what the server delivers, races questions against the app, and allows a seated conversation's own `sidecar` commands. `tools/mod/module.ts` puts a hash of the code it loads into the server's build, which is how a server that starts knows the agents that still run other code.
- **The plain hooks**, `hooks/hooks.json`, run `sidecar hook <event>` where a Team or Enterprise login passes over the mod's own events: the rules at the start, permission dialogs, blocked calls, what a compaction keeps, a model switch and the end of a turn. `cli/verbs/conversation/hook.ts` hands Claude Code's words to `POST /api/cli/hook/<event>` and prints the answer.
- **The page agent**, `lib/web/page/agent.ts`, runs in the page of a Web artifact and tells the app its blocks, selections and links. `lib/web/page/framed.ts` does the same in a page Sidecar frames sandboxed (`server/utils/frame.ts`). `lib/web/page/protocol.ts` holds what both sides say.

Every process tells one log, `lib/log`, where `Log.note` takes facts and never sentences. The server and the shell write it themselves, and hear their own console and commands through Node's diagnostics channels (`lib/log/listen.ts`). The app posts to `/api/log` and a broken hook of the mod to `/api/sessions/key/broken`. `tools/log/module.ts` cuts the build's source maps down to Sidecar's own lines, which is how an error gets its place.

No route hands a page a file Sidecar keeps for itself, which is anything in `~/.claude/sidecar` but the artifacts and uploads: whatever serves or tracks a file asks `Sidecar.isPrivate` in `lib/sidecar/paths.ts`.

## Where state lives

Sidecar's own files are under `~/.claude/sidecar`, which is `Sidecar.home()`, and `CLAUDE_CONFIG_DIR` moves the whole `~/.claude`.

- `sidecar.db`, with its schema in `server/db/schema.ts` and its migrations in `server/db/migrations`:
  - `events` is the event log every window follows (`server/db/events.ts`).
  - `documents` holds one JSON value per kind and key, for whatever has no table of its own (`server/db/documents.ts`).
  - `entries` holds the streams that only grow, such as a channel or a person's history (`server/db/streams.ts`).
  - `asks` holds what waits on the user (`server/utils/asks/store.ts`), and `search_docs` the search index (`server/utils/search/store.ts`).
- `config.json` is what the user edits by hand (`lib/config.ts`).
- `artifacts/` holds pages, notebooks and each workstream's `.md`, with its stamp (`lib/artifact/stamp.ts`).
- `projects/` holds each project's, domain's and team's `rule.md` (`lib/rule/store.ts`), and a project's folder there is where its Project Lead and leads run (`server/utils/project/home.ts`).
- `log/` holds a file per day of what broke, was refused or was slow, for the last seven (`lib/log/day.ts`).
- `versions/<key>` is a git repo of each file a conversation wrote (`server/utils/version/repo.ts`), and `review/` what the user last kept of it (`server/utils/review/keep/book.ts`).

Beside it, `~/.claude/sidecar-backups` holds what `pnpm backup` copied, a folder per backup laid out as `~/.claude` is, with a `backup.json` that lists its pieces (`tools/backup/store.ts`).

Claude Code's own files are read where they are: the registry of live processes in `~/.claude/sessions`, with each one's inbox socket (`server/utils/conversation/list/registry.ts`), the transcripts in `~/.claude/projects` (`server/utils/conversation/list/transcripts.ts`), background jobs in `~/.claude/jobs` and `settings.json` (`server/utils/permission/rule.ts`).

A conversation is known by its key, the first 8 hex of its session id (`keyOf` in `server/utils/conversation/list/paths.ts`).

## Where code goes

A path reads kind, domain, thing, so one domain has the same word in every kind folder, and `ls` of a kind lists its domains.

- `server/utils/<domain>` is the logic, and `server/api` the routes that call it. `/api/sessions/[key]` is one conversation, `/api/tasks/[slug]` one workstream, and `/api/cli` one route per CLI verb.
- `app/components/<domain>` draws it, `app/stores` holds its shared state, `app/composables` its behaviour in a component, and `app/utils` its logic with no state. `app/composables/api` hands it every call to the server.
- `shared/api` holds every call the page and the shell make to the server, one file per domain, and nothing else in `app/` or `desktop/` fetches.
- `shared/types` holds every wire type, where `shared/types/events.ts` names every event, and `shared/utils` the logic both the server and the app run.
- `lib` is what the server, the CLI, the mod and the shell import, with no Nuxt in it.
- `hooks` is the mod, `cli` the CLI and `desktop` the shell.
- `agents/` holds the role files, `rules/sidecar.md` what every session is told, and `rules/roles.md` who does what, which every agent with a role is told and people read too.
- `tools/` holds the scripts behind `package.json` and `.github/workflows`, and `native/owner-check.swift` is the Touch ID helper the build compiles.

## Names

Every file's target path is in the target tree, `~/.claude/sidecar/artifacts/sidecar-target-tree.md`, and each domain pass moves its files there. `pnpm check:structure` counts the misses of the first five rules.

1. A shared first word is a folder, and a file never repeats its folder's word, so `app/stores/git-log.ts` becomes `app/stores/git/log.ts`.
2. A file never sits beside a folder of its own word. A domain with one file in a kind is `<domain>.ts`, and a domain with more is a folder.
3. A folder inside a domain holds at most 15 files. A kind root such as `app/utils` or `shared/api` holds one entry per domain, so it has no limit.
4. `index.ts` is a domain's surface. It lists what the domain exports and holds no logic.
5. A domain goes one group deep, as in `conversation/turn/`.
6. One word per domain, singular, the same in every kind folder, taken from the list below. A new domain adds its row here first.
7. A file is named for the thing it holds, a noun the product uses, in kebab-case. `useScrollAnchor.ts` becomes `conversation/scroll-anchor.ts` and still exports `useScrollAnchor`.
8. `shared` is code the browser also runs, and every wire type lives in `shared/types`. `lib` is Node code with no Nuxt in it. No folder is named after the product.
9. A URL under `server/api` and a CLI verb keep their words, because running agents and old hooks call them. `/api/sessions` stands for `conversation`, and `/api/tasks` and `sidecar task` stand for `workstream`.

A component's tag comes from its path, with a repeated word dropped, so `channel/post/bar.vue` is `<ChannelPostBar>`, the same as `channel/post-bar.vue`. A composable keeps its export and a store its variable, which is its id. A domain with several stores is one call that `defineStores` in its `index.ts` makes, so the git tab's log is `$git().log`, `$log` in `app/stores/git/log.ts`, and never `$gitLog`. `app/components/prose/` is taken, because `@comark/nuxt` registers it as global components with no prefix, and so are the tags `<Markdown>` and `<MarkdownDocument>`, which it registers from `@comark/vue` over `app/components/markdown/index.vue`, so Sidecar's renderer is `markdown/message.vue`, `<MarkdownMessage>`. The server imports its own code by name. In `app/`, composables, `app/utils`, stores and `shared` auto-import from their top level only, so a folder there does through its `index.ts`, which `nuxt.config.ts` lists as `*/index.ts` in `imports.dirs`, and nested stores need `pinia.storesDirs`.

- `account`: the Claude account, its logins and its plan
- `agent`: every agent at once: who is awake, and putting them all to sleep
- `api`: the page and the shell asking the server, one file of functions per domain
- `artifact`: a page or notebook in the artifacts folder, the catalogue, and each conversation's list of pages
- `attachment`: a file pasted, attached or uploaded with a message
- `background`: what a conversation left running: its shells, tasks and workflows
- `bench`: where Chief of Staff works on folders that are no project yet: what it may read, the room it writes in, and Sidecar's own tools for it
- `board`: a project's tickets in their columns, and what is said and pressed on the open one
- `brief`: a card per project, its own only for a Project Lead
- `build`: the app bundle the server hands out
- `channel`: a workstream's channel: posts, reactions, members, guests and who a mention reaches
- `chief`: Chief of Staff, the one of all of Sidecar that ⌘K brings over the whole project, its space one level up with every project beside its chat, and what needs you, over the Project Lead's chat
- `chrome`: the window frame: sidebar, nav, toasts, theme
- `claude`: the installed Claude Code: its binary, version, update and restart
- `command`: a slash command and its sheet, in the app, the server and the mod
- `comment`: the threads on a page
- `composer`: the prompt box, the text you format in it, its pieces and its mentions
- `config`: `config.json`, the settings edited by hand
- `conversation`: one Claude Code conversation as the app shows it, in the groups `list`, `reach`, `turn`, `process` and `config`
- `desk`: the asks waiting on you, and handing a workstream to a lead
- `desktop`: the Electron shell as the app and `lib` see it: `window.sidecarShell` and the bundle id
- `diagram`: a diagram drawn from its source
- `diff`: two texts side by side and their hunks
- `dock`: the terminal dock and its tabs
- `domain`: a project's domain: its title and icon
- `edit`: a ⌘⇧K proposal written into a page
- `editor`: the code editor in Files, Monaco today, and the block editor's blocks and its patch save
- `emoji`: emoji and their groups
- `event`: the event log and the streams that carry it
- `face`: the view a conversation shows: chat, files, git or review
- `file`: a file on disk as the app shows it: the tree, the editor, the files a conversation touched
- `follow`: pointing the app at a conversation
- `frame`: a page drawn inside the app: in the chat, the reader or a preview
- `git`: the Git tab and every git command
- `helper`: a little one of Chief of Staff or a Project Lead, called Sprout on screen, on one long job: starting it, its thread in the room, its card and its way home
- `html`: HTML read the way a browser reads it: a page's elements, its words and its title
- `icon`: an icon Chief of Staff draws for a project or a domain
- `issue`: something Sidecar noticed that Chief of Staff, or the Project Lead where it is about a project, tells the user of first, in its own words or in Sidecar's where no agent can write, once until it is over
- `link`: a link a conversation printed, and the local files a link opened
- `log`: what went wrong or slow, kept by day with none of the user's words
- `look`: how an agent's face looks: its domain's color, its eyes and shape, what a lead wears and Sprout drawing that, and the color a Project Lead takes from the project's logo
- `markdown`: Markdown rendered: a `.md` page on the server, a message in the app, and the registry of Ink components in it
- `model`: the model and effort a conversation runs on, and the fast model the server asks
- `notebook`: a `.ipynb` and its Jupyter kernel
- `notice`: the asks' lines
- `org`: the tree of projects, domains, teams, workstreams and conversations
- `owner`: the Touch ID gate and the asks only the owner answers
- `person`: an agent's person: memory, career, the layer handed at spawn, and the user's profile
- `personality`: an agent's voice: the trait mix, the drafter at spawn and the drafts held until they land
- `permission`: a tool call waiting on a yes, and the allow and deny rules in `settings.json`
- `preview`: the overlay that shows a page or a picture large
- `power`: the Mac staying awake while Sidecar is open
- `press`: what you press in a reply or a post: ask, question, route ask, ticket action, a button and what it reads, who may write it, what it did
- `project`: a project, its folders, purpose and domains, the Project Lead who runs it, and New project
- `proposal`: the domains and rules Chief of Staff proposes for a new project
- `pull`: a PR on GitHub, how it stands and what is done to it, through the user's own `gh`
- `question`: an AskUserQuestion: the app's answer and the mod's long-poll
- `reaction`: an emoji on a message in a chat
- `review`: what an agent changed that you have not kept
- `rule`: the `rule.md` a project, domain or team loads
- `run`: a run configuration and its output
- `search`: the semantic index
- `server`: Sidecar's server as a process: its address, launchd, the lock
- `shell`: a command run from the chat: one an agent attached to its message or put behind a button, one it waits for, or one typed after `!`
- `side-question`: a blank Claude asked beside a comment
- `sleeper`: the files an agent asleep for weeks still holds, and asking once whether they can go
- `team`: a permanent workstream in a domain: its seats, hires and raises
- `terminal`: a pty and its screen
- `text`: words and numbers formatted for the reader
- `ticket`: a temporary workstream on a project as its board shows it: label, testers, review, chat, subtasks and blocks
- `title`: the conversation title grammar the tree and the channels read
- `uninstall`: Sidecar leaving the Mac: what goes and what stays, the Touch ID that starts it, and each step the server takes before the CLI removes the server itself
- `update`: Sidecar's own next version: looking for it, its download, and putting it in place
- `usage`: a conversation's context and cost, and the plan's limits
- `version`: each version of a file a conversation wrote, and restoring one
- `wait`: what an agent waits for while Sidecar looks: a PR, a ticket, another agent
- `web`: a Web artifact, a real page in a `<webview>`
- `workstream`: a workstream and its lane: state, escalate, history, spinoff, trash
- `worktree`: the git worktrees agents work in, removed once their job is over
- `wrap`: agents that finish and sleep while the plan is nearly used up, and whether they go on by themselves

`conversation` replaces `sessions` and `session`, which stays only for Claude Code's own session id. `workstream` replaces `task` and `lane`. `comment` replaces `threads` and `review` where it meant comments, `git` leaves `review/git`, `follows` across a /clear is `move` inside `conversation`, and the mod's question long-poll is `question`, never `door`.

## Nine walks through the code

**1. A message from the app reaching a conversation.**

1. `app/components/composer/input.vue` emits `send`, and `$composer().prompt` in `app/stores/composer/prompt.ts` queues the draft and posts it to `server/api/sessions/[key]/message.post.ts`. `UserWords` in `server/utils/conversation/reach/user.ts` puts the reactions the agent has not read ahead of it, and a reaction with no message after it goes the same way by itself.
2. `deliver` in `server/utils/conversation/reach/inbox.ts` finds the process in the registry, wakes it when it is offline, waits until its mod has reported and for any hold, and writes the words to the process's inbox socket with Sidecar's marker (`server/utils/conversation/reach/marker.ts`).
3. `hooks/conversation/delivery.ts` takes it at `session.receive`: a control such as a stop or a command runs in the mod, and anything else goes on as the user's words.
4. `Landings.after` in `server/utils/conversation/reach/landing.ts` waits for what the mod says became of it, so the prompt keeps words that Claude Code dropped as a repeat.

**2. An agent's post reaching a channel and the page.**

1. The tool `post` in `hooks/channel.ts`, or `sidecar task <slug> post` in `cli/verbs/task/channel.ts`, asks `server/api/cli/channel/post.post.ts`, and `ChannelCli.post` in `server/utils/channel/cli.ts` opens the workstream and the author. What either prints is written in `server/utils/channel/text.ts`.
2. `Channels.post` in `server/utils/channel/post.ts` finds who it mentions (`server/utils/channel/reach.ts`), appends it to the `channel:<slug>` stream and sends each of them a note through `deliver`.
3. `ChannelSync.changed` in `server/utils/channel/sync.ts` publishes `channel.changed`, `server/api/events/stream.get.ts` pushes it to every window, and `app/stores/channel.ts` reads the channel again.

**3. A comment on an artifact going back to its author.**

1. Comment mode in `app/composables/comment/pick.ts` puts the pick in the prompt, and `usePickThreads` in `app/composables/pick-threads.ts` saves its thread to `server/api/artifacts/[slug]/review.post.ts` before the message goes.
2. `server/utils/comment/change.ts` keeps the thread in the database, or on the Web artifact's record.
3. The message names each saved thread and takes walk 1 to the conversation in front.

**4. A conversation appearing in the tree.**

1. `app/composables/conversation/list.ts` asks `server/api/sessions.get.ts` once for every agent's conversation, and then for the rows that `session.changed` names. `SessionNews` in `server/utils/event/news/session.ts` publishes that when a row differs from its last look, which a write to Claude Code's folders, a turn or another event wakes (`server/plugins/news.ts`).
2. `liveSessions` in `server/utils/conversation/list/live.ts` joins the registry, the jobs, the transcripts, each conversation's pages and its seat (`server/utils/team/seating.ts`) by key, and keeps the ones that hold a seat.
3. `Org.treeOf` in `app/utils/org/tree.ts` places each one by its seat and never by its title. `app/components/org/tree.vue` draws the result.

**5. A page opening as a Web artifact.**

1. `useLinks` in `app/composables/link.ts` hands a pressed link to `$web().open` in `app/stores/web.ts`, which ends in `openRecord` in `server/utils/web/records.ts`, and that takes the record already on that address or writes a new one.
2. `$follow().show` in `app/stores/follow.ts` then turns the conversation to Artifacts with that record open.
3. `app/components/web/frame.vue` draws a `<webview>` in the shell's own partition, the shell puts the page agent into it, and `useWebAgent` in `app/composables/web/agent.ts` turns what the agent says into comment targets, find hits and the page's trail.

**6. What an agent does reaching the chat as it happens.**

1. `hooks/conversation/live/register.ts` hears every row the conversation keeps and every piece of the reply being written, and `hooks/conversation/live/outbox.ts` posts them in order to `POST /api/sessions/<key>/live`, faster while someone has the chat open. Claude Code runs none of a mod's hooks on the mod's own calls, so what a command prints goes through `appendLive`.
2. `LiveTurns.hear` in `server/utils/conversation/turn/live.ts` reads the rows with the transcript's own reader and tells everything that follows a turn through `LiveTurns.heard`.
3. `server/api/sessions/[key]/stream.get.ts` sends them to the open chat. Each event carries its place in line, so a window that reconnects gets what it missed. `openSpacing` in `server/utils/conversation/turn/spacing.ts` lets the messages of a burst in one by one, and whatever came after one waits behind it.
4. `app/composables/conversation/view.ts` reads the transcript once and follows the stream from there. `fold` in `app/utils/conversation/fold.ts` leaves the messages in the chat and puts everything else a turn did behind one line, which `app/utils/conversation/turn/activity.ts` writes.
5. When the server starts, `LiveMods.refresh` in `server/utils/conversation/process/mod.ts` runs `/reload-plugins` in every agent whose mod has other code, and Claude Code waits with that until the agent is idle. The chat leaves the lines of such a reload out (`server/utils/conversation/row/reload.ts`).

**7. An agent texting the user.**

1. `hooks/message.ts` registers the tool `message`, whose description tells the agent that the user reads these messages and nothing else.
2. A call posts to `POST /api/sessions/<key>/said`, where `SentMessages.take` in `server/utils/conversation/turn/message.ts` refuses what does not hold in words the agent can act on. The message itself comes with its row, as in walk 6, and `server/utils/conversation/row/said.ts` reads it.
3. Work starts with a message, whether the user asked for it or another agent handed it over. After their words, or a handover that starts a turn, `hooks/conversation/plan.ts` holds the first call that starts something, or any call from ten seconds on, once, when `Owed.plan` in `server/utils/conversation/reach/owed.ts` says that the user has read nothing yet.
4. Nothing the user writes goes unanswered, and only a reaction may, and nothing Sidecar raises with Chief of Staff goes untold: when the agent would stop, the plain `Stop` hook asks the server whether they heard back (`server/utils/conversation/reach/stop.ts`), and without an answer the turn goes on, up to three times.
5. An agent that sent no message is heard through the last words of its turn, which `shared/utils/conversation/closing.ts` tells apart.

**8. A little one doing one long job.**

1. `sidecar helper start` posts to `/api/cli/helper/start`, and `HelperStarts.byLead` in `server/utils/helper/start.ts` launches a conversation with the brief as its first message. The brief is also the first post of a thread in the room of whoever started it, a workstream stamped `kind: room` with its project, or with none where that is Chief of Staff, and the job is one document of kind `helper` under that post's id.
2. Its messages take walk 7 until `SentMessages.take`, which hands them to `HelperThread.text`, so each one is a post in the thread.
3. A post in the room goes to `HelperWork.hear` in `server/utils/helper/work.ts`: in a little one's thread it is delivered to that little one, and anywhere else to whoever leads the room. `HelperJob.next` in `shared/utils/helper.ts` moves a job between `working`, `waiting`, `done` and `home`, and `server/plugins/helpers.ts` tells it when a turn stops or goes on.
4. `sidecar helper done` tells whoever started it through `Issues.tell`, and `app/components/helper/card.vue` draws the thread as the job's card, which `app/utils/conversation/helper.ts` puts where the job started. A press opens the thread in its channel, or in the prompt through `$chief().openJob`, since Chief of Staff has no channel.
5. Once the result was read, or the user or whoever started it sent it home, `HelperHome.sweep` in `server/utils/helper/home.ts` deletes the conversation, its transcripts and its seat. Words in the thread after that start a new little one.

**9. A button an agent wrote running a script.**

1. `MessagePieces` in `shared/utils/conversation/message/pieces.ts` cuts a message into its words, its parts and its buttons, and `app/components/conversation/bubble/piece.vue` gives each a bubble. `PressParts.wrongIn` in `server/utils/markdown/parts.ts` refused, as the agent sent it, whatever does not read.
2. `app/components/press/button.vue` shows what the press does, from the same `PressButtons` the server reads, and posts the button's name and what stands in the controls to `/api/presses`.
3. `PressWork` in `server/utils/press/work.ts` finds the button in the transcript, checks each value against its control, and does the lines in order. A command goes to `ShellRuns.press`, which hands it the values as its environment, and a PR to `PullLooks.act`.
4. `press.changed` brings each step to the page, and `app/components/press/run.vue` draws it.
5. `PressTell` tells the agent through `deliver`, with what was set, printed and failed. A command that `sidecar wait --run` started takes the same `ShellRuns.press` and is told by `Waits`.

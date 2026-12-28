# The mod

What Sidecar hears from a Claude Code session comes two ways. The mod, `hooks/register.tsx`, runs inside the session and
hears its turns, tool calls and rows. The plain hooks in `hooks/hooks.json` run the CLI, `sidecar hook <event>`, which hands
what Claude Code says to `POST /api/cli/hook/<event>` and prints what the server answers. On a Team or Enterprise login, or
a Mac with managed settings, Claude Code passes over a mod's `classic.*` events, its prompt sections, its compaction and its
settings, so whatever needs one of those is a plain hook: the rules at the start, a permission, a call auto mode blocked, what
a compaction keeps, a model switch and the end of a turn. With Sidecar down a plain hook says nothing, and Claude Code goes on
as if it were not there.

## The sessions it works in

The plugin is loaded in every Claude Code session on your Mac, and works in Sidecar's agents alone. An agent is a conversation
that holds a seat, which the server gives as it starts one. A session you start yourself holds none, so it gets no rule, no
tool, no card and no notification, the app never lists it, and nothing of it is kept. `sidecar` is refused in it, while a terminal
of your own, with no Claude Code around it, takes every command that is yours.

The mod asks once, `GET /api/sessions/<key>/seat`, before it says or adds anything (`hooks/agent.ts`). A yes lasts as long as the
process, because an agent keeps its seat through a `/clear` or a move, and a no lasts as long as the session's id. The server
settles the same question for a plain hook and a `sidecar` command in `server/utils/team/own.ts`, which waits out a launch or a
move in flight before it says no. With Sidecar down nobody knows, so the mod asks again every 15 seconds, and an agent begins
once Sidecar answers.

## What it does there

Typing in a session's prompt points Sidecar there, at most once every two seconds, and never
holds up a keystroke, and the page ignores that point, as the follow section below says. Each turn also leaves an empty `~/.claude/sidecar/conversations/<session key>`, which
is how Sidecar still lists an agent after it has ended. A turn that ends on the main loop with an
answer, and a prompt you type, go to `sidecar task --heard turn` and `--heard message` on stdin, which keeps them
only for an Individual Contributor's conversation, in its workstream's history. A subagent's or a teammate's turn
start and end go to `POST /api/sessions/<key>/agents` as `{ id, state }`, `working`, then `idle`, or `offline` when the
turn was aborted, since `$.agent.list()` has already dropped a finished subagent by its `turn.complete`. The review
module's `turn.start` and `turn.complete` hooks hand them over, because a plugin hooks each event once.

An AskUserQuestion call races its own dialog against Sidecar. The mod's `tool.call` hook opens the question
with `POST /api/questions/<tool id>` and the session's key, which the server publishes as `question.changed`
and lists at `GET /api/questions`, runs the dialog, and at the same time long-polls
`GET /api/questions/<tool id>/answer`, which the server holds for 20 seconds before answering empty. An answer
Sidecar posts within those seconds, or in the two after one ends, comes back to the hook, which returns it as
the tool's result and so closes the dialog. However the call settles, a pick in either place or Esc
interrupting the turn, the hook closes the question with `DELETE /api/questions/<tool id>`, which also ends its
poll. With Sidecar down it tries again every five seconds, and the dialog answers as it always did. A Sidecar
that restarted under an open question has forgotten it and answers the poll with a 404, which makes the hook announce
the question again, so it is back in the list within five seconds of the server being up and takes a pick at once. The
server answers a body it cannot read with a 400, and the hook's rest between retries is a `sleep` process, because a
hook's ten second budget counts a clock wait and no other call.

A tool use that needs your permission runs the same race. The plain `PermissionRequest` hook, which the engine
runs beside the terminal's dialog, asks the server, which opens a question headed with the tool and asking what it runs, a command, a path or
a URL, under a `permission-<uuid>` ref, with Allow once, Allow always and No. Allow always shows only when the engine
suggests rules, and says where they land, as `Allows Bash(git push:*) in your local settings`. A pick comes back as
the hook's `decision` (`server/utils/permission/dialog.ts`): Allow once allows the call, Allow always allows it with the suggested rules as
`updatedPermissions`, and No, or any answer it does not know, denies it. The chat draws the question under the newest
row. The engine leaves the hook running when the terminal's dialog is answered Yes, so the server ends its wait
when the mod says the same call ran, or that the turn is over, and a No or Esc in the terminal ends the hook, whose dropped
connection closes the card. A hook asks again under the same ref, so a card outlasts a restart of the server. AskUserQuestion and ExitPlanMode keep their own flows, because the engine
ignores an allow for a tool that needs the person.

Neither ask needs a terminal. In a `claude --bg` conversation with nothing attached the dialog sits on Claude Code's
own background screen and the registry says `waiting`, the same two hooks run, and a pick from the chat
settles the call and the turn goes on, however long the ask has waited.

Every row the main conversation keeps, and the reply while it is being written, goes to Sidecar as it happens through
`POST /api/sessions/<key>/live`, which walk 6 in `ARCHITECTURE.md` follows. A hooks module takes one hook per event without
a filter, so `hooks/conversation/live/register.ts` keeps `session.append` and `tool.call` and the hooks that own
`session.start`, `turn.step`, `turn.complete` and `session.compact` call into it. With Sidecar down the rows wait in the
mod and go out in order once it answers, up to 1,000 of them, past which the chat reads the transcript again.

The mod gives every agent whose chat is open to you a tool named `message`, `hooks/message.ts`, and an agent texts you with
it: words, a question with the answers you press, or pick from a menu where there are three or more, what stands under them, and emojis for your newest message. Its
description says that you read these messages and nothing else, and what each part takes. A call runs without asking,
checks its question, attachments and emojis at `POST /api/sessions/<key>/said`, and comes back with what to put right when
one does not hold, while with Sidecar down it only skips that check. A turn your words started can't end before you got a message or a reaction for them: the mod
posts what reached the turn to `POST /api/sessions/<key>/owed`, and at the plain `Stop` hook an agent that said nothing is told so and goes on, up to three times, after
which its last words stand as the answer. A turn only your reaction started owes nothing, so the agent answers it, reacts back
or does nothing. What you write in a channel or on a ticket is answered there.
A subagent's call is refused, since only the conversation you read texts you. A prompt you type in
the terminal gets one line of context that you read the plain reply there.

It also gives the tools `post` and `channel`, `hooks/channel.ts`. `post` says something in a workstream's channel, answers
in a thread and reacts to a post, and `channel` reads what is new there, or the whole of it with `whole`. Both ask the
routes `sidecar task <slug> post`, `react` and `channel` ask, `POST /api/cli/channel/{post,react,read}`, with the CLI's
secret, and Sidecar's server writes what they answer, so the agent reads the same words either way. A call runs without
asking, since the server refuses whoever is not in the channel, and a subagent's call meets the usual question. With
Sidecar down a call waits 8 seconds for its restart. A post answers once each member it names was reached, up to two
minutes, past which the agent hears that it may be up and reads the channel before it posts again. A note in an agent's
inbox carries the input of the call that answers it.

A message Sidecar delivers is unwrapped by the `session.receive` hook, which then tells Sidecar with
`POST /api/sessions/<key>/landed` and `{ text }`. That call never holds the delivery up. Claude Code drops a message
that repeats the last one its sender sent within half a minute, and names only the first drop of a run in a notice, so
the mod counts a repeat itself and listens for that notice for the other reasons a message is dropped. The words you
send enter as your own prompt, which Claude Code never drops as a repeat. The delivery waits for the mod's word up to
`SIDECAR_VERDICT_MS`, three seconds by default. A dropped message comes back as
`{ delivered: false, reason: "dropped-as-repeat" }`: the prompt and a workstream's message box
keep your words and say to change them, a channel post lists the member under `repeated` and its author reads that
Claude Code dropped it, and `relay` prints `dropped`. A control such as Stop never waits, since the mod takes it itself.

The menu on the pane's name holds Changes, for the review described below, and Git, for the repo as git sees it.
`server/utils/git` is the one place the server runs git, and the client never does. Git lists the working tree
against HEAD, staged and unstaged apart, the branch with its upstream, and in a worktree the commits and files since
the merge base with the base checkout's default branch, with the base read from `git worktree list`. The button pushes
the worktree's branch to the default branch on origin as a fast-forward, then fast-forwards the base from origin, and
runs `pnpm install --frozen-lockfile` there when the commits change `pnpm-lock.yaml`, so a refusal from a hook or from
a moved main leaves the base untouched. A base with no remote lands alone. It never forces, resets or skips a hook,
and each step shows the command it ran and what git answered.

Under the Working tree chip Git is one tree with a box on every row, a hunk's box in the viewer's seam and a
box per line when a hunk mixes two things, and what is checked is what is staged. `Commit` runs the repo's hooks from
a message field that can draft from the staged diff with the fast model, `Commit and push` runs part of the same
landing under one confirm and, when a check of that landing already fails, says so on the button and offers `Commit
alone` with nothing committed, Amend only offers a commit that is on no remote, and a roll back keeps the discarded text
in `~/.claude/sidecar/rollbacks` so Undo restores the file and its stage. A press carries the head and a hash of the
index, and the server answers 409 when either moved, because an agent can be writing in the same tree. By turn groups the changes by the turn of the conversation that made
each line, read from the transcript, so one box stages what one turn did across every file it touched. A commit that has not left this repo can be undone,
which is `git reset --soft HEAD~1`, so its stage and its message come back as they were.

The Log chip puts the graph in the main panel with the commit's files in the list and its diff below, a hollow dot being
what is only here, so what a push would send reads at a glance, and it filters by branch, author, path and text or hash.
Blame runs in the viewer at the shown revision. The branch name opens Branches: switch, a new branch, rename, compare any
two and Update, which is a fetch and a fast-forward, and a diverged branch is shown and left alone. A switch runs only on
a clean tree, because git would otherwise carry changes onto the other branch under an agent. Another branch in the base
pushes to its upstream, or publishes when it has none. The Worktrees chip lists every worktree with its conversation and
whether it landed, and one with no changes and nobody online can be removed, with the branch and its commits kept. A confirm that
moves the base names who stands on it. None of this forces anything, and a refusal shows the check that made it. A
commit made by a conversation shows that conversation in the log, matched from the commands in its transcript, and one
press opens that turn in History.

The server keeps what you review, and the mod only hands it what happened, on `POST /api/cli/review` with the CLI's
secret. Around each edit by Edit, Write, NotebookEdit or a shell command, the server reads what the file held before and
after, so it knows which lines are that agent's, in `~/.claude/sidecar/review/<session id>/review.json` beside a `blobs/`
folder of contents by hash. Every call names the live session id, because a `/clear` carries on under a new id with no
`session.start`. An edit waits at most two seconds on a server that does not answer, then runs unreviewed.

What you review is measured against the file as you last kept it, in `server/utils/review/keep/`. Keep moves that mark up
to now. Undo takes that agent's lines out with a three-way merge, for one change, a file or all of them, and leaves the
lines somebody else wrote since. Where another agent changed the same lines, all of them leaves that file alone and names
who, and Undo on the file itself asks before it takes back both. Lines the agent has committed go with a new commit,
`revert: changes to <file>`, after a word from you, so the history stays as it was and what you staged stays staged. Put back
returns what an undo took until the agent's next turn, and ⌘Z and ⌘⇧Z step through the last 50 of these, unless the file
changed since. While the agent works all of this waits. The server tells an agent what you undid or put back, in one line in its
conversation, at once when it runs, or as its next turn begins.

A message that fails with "Not logged in · Please run /login" runs again by itself once a login lands, in
`hooks/account.ts`. Claude Code reads a new login on the next message, a spare process from before the login
included, but it never runs the failed one again. So when a main-loop turn ends in an error while
`$.session.authorize()` holds no login, the mod keeps that message and asks every 3 seconds, and the first answer
with a login submits it again as your words. A later message that gets an answer drops it, so nothing runs twice.
Only the text runs again, not an attached image. A login from your terminal, the dock or another conversation all
count, because the mod asks the session and not the file.

Sidecar's URL is the `url` option in `/config`, `http://sidecar.localhost:4747` by default: its own name
and port, so it never shares an origin or a port with another app on `localhost:3000`. The name needs no
setup, because Chrome, curl and Node resolve any `*.localhost` to this machine and the dev server accepts
those names; the port is `devServer.port` in `nuxt.config.ts`. Typing's point goes to `localhost` on the
same port, and the CLI gets the option as `SIDECAR_URL`, or as `CLAUDE_PLUGIN_OPTION_URL` in a plain hook.

```
POST /api/follow  {"key":"<8-hex session key>"} | {"place":{…}}  ->  {"listeners": <open pages>}
```

The key is the conversation someone is typing in, which the mod sends, and the place is where a clicked Mac
notification goes. Sidecar keeps the latest target in memory and streams it to every open page on `/api/follow/stream`,
and a page that connects later gets it first, so a click lands in a window it has just opened. Sidecar
no longer reads Terminal: a new osascript every second left WindowServer about one Mach port each, and after
about 100 awake hours WindowServer ran out of ports and macOS logged the user out.

Typing in a terminal never switches Sidecar to that conversation: a page follows a key only while it already shows it.

What Sidecar sends a session, notes and Stop alike, opens on a `[[sidecar]]` line
(`[[cc-sidecar]]` and `[[mode-relay v1]]` in transcripts from before October 2026) and reaches Claude Code as a peer message.
The line carries `slug=<slug>` when the message is about a workstream and `from=<key>` when another conversation sent it.
The sender is an explicit `from` on `sendToInbox` and `deliver`: the CLI passes its own conversation, read from
`CLAUDE_CODE_SESSION_ID` at its edge, the server passes an agent's key for an agent's post, and what you send from the
page carries none.
Claude Code frames a peer message, with the "Another Claude session sent a message:" line above it and the
"This came from another Claude session" paragraph below, only when it stores the row, after
`session.receive` has run. The marker and `from_plugin` are whatever a process running as you wrote on the socket, so
before the mod trusts a body under the marker it posts it to `POST /api/sessions/:key/sent`. The server answers from
its own record of what it wrote to that conversation in the last two minutes, once per send, and says whether a route
that passed the page check sent it. A body with no record keeps Claude Code's frame and a control in it runs nothing.
A recorded body you sent from the page is your prompt: `session.receive` takes the delivery and submits your words with
`$.prompt.submit({ text, asUser: true })`, so the row is the plugin's `asUser` one and auto mode reads it as yours, as it
reads what you type at the terminal. During a turn the words wait in the session state for a tool call to be under way,
since only then another step is sure to come. `joinWords` in `hooks/conversation/words.ts` submits them with `wait: false`,
and the agent reads them as that call ends, answers with its `message` tool and goes on. Claude Code takes such a submit from
the hook that received the words and refuses it from one on the tool call, a timer of that hook included. It lets the words
speak for no person, so auto mode takes no approval from them, and a step it refuses reaches you from Chief of Staff, for you to
allow. A turn that ends with words still waiting, on its last answer or on Stop, lets them in as a prompt of their own, which
auto mode reads as yours. When the server's record says the body is a channel note of yours,
the mod's `session.append` hook on that prompt splits its row into two blocks, the note's words then its hints, which the chat
reads as a note and which no prompt you type becomes. One that joins a running turn is kept as one text, which the chat
tells by the `sidecar task` commands it carries. Any other recorded body, a relay, an agent's note or Sidecar's own,
stays a peer message: `session.receive` drops the marker and at an idle prompt `session.append` takes the frame off the row,
and the conversation shows only what was written. What you undid, the chat's Stop, its
model and its commands are the whole body under the marker, run by `session.receive` and never shown; a note
that only quotes one is left alone. Stop aborts the main loop's running turn, whose id the mod holds from
`turn.start`, and a model runs `/model` with it once the session is idle. A command runs `$.command.run` with
its name and arguments, so the session writes the rows the terminal would, and one the session refuses is written
as a command row with the engine's reason under it. `commands` has the mod post the session's `$.command.list()`
to `POST /api/sessions/:key/commands`, with the plugin each command comes from, and the server adds the screen each
builtin draws and the aliases the engine lists under one name, and the mod posts it unasked when a session with a person at its prompt starts. That turn id and the delivered bodies waiting for their rows live in the session state,
so a reload of the mod keeps them:

```
[[sidecar]]
{"do":"approve"|"reject","paths":[...]}
{"do":"accept-lines"|"reject-lines","path":"...","old":[1-based],"new":[1-based]}
{"do":"undo"|"redo"}
{"do":"stop"}
{"do":"model","model":"claude-sonnet-5-5"}
{"do":"command","name":"compact","args":"keep the plan"}
{"do":"commands"}
{"do":"breakdown"}
```

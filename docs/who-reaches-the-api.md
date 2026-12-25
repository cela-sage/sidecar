# Who reaches the API

Every `/api/` route answers Sidecar's own hosts and nothing else, which `server/middleware/cors.ts` decides through
`shared/utils/own-host.ts`. An allowed `Origin` is `sidecar.localhost`, `localhost` or a `stream-*` host under either, over
http on the port the request came in on, and `Access-Control-Allow-Origin` echoes it. Any other `Origin` gets 403 on a read
and on a write. That includes `Origin: null`, because a sandboxed frame on any site sends it, so a page opened from
`file://` can't post here either.

A few writes answer the page alone, through `server/utils/artifact/own-page.ts`: a card's answer, the rules and `/config` writes,
what the window tells the log through `POST /api/log`, the routes under `/api/tasks` that write as you, which are `POST /api/tasks` and `POST /api/tasks/:slug/channel`, `/react`, `/invite`,
`/uninvite`, `/decide`, `/kill` and `/resume`, `PATCH` and `DELETE /api/tasks/:slug` and `PUT /api/tasks/:slug/description`,
`POST` and `DELETE /api/tasks/:slug/lead`, `POST /api/spawn` and `POST /api/assistant`, which start a conversation whose first
prompt reads as yours, `POST /api/sessions/:key/review`, `POST /api/dock/session` and `/shell` and the terminal's websocket, and
`POST /api/sessions/:key/command`, `/model`, `/stop`, `/reactions`, `/clear` and `/unclear`, while the mod's own `POST /api/sessions/:key/defaults` stays open, and
`POST /api/sessions/:key/message` and `POST /api/sessions/message` deliver anything else with no marker, so Claude Code stores
it framed as another session's and it never reads as your words or runs as a control, and they refuse one whose text opens on
the marker. The page takes two proofs. The `Origin` tells Sidecar's page from a web artifact, and a token tells the signed app
from a curl that copied the `Origin`. The app's main process says hello once per launch with `POST /api/desktop/hello` over
Node's own http, and `server/utils/desktop.ts` asks `lsof` which one process holds the other end of that connection and
`codesign` whether it is `local.sidecar.desktop`, signed by team `WHH7D6M363`, which signs Sidecar's releases, and running with
the hardened runtime, which a build from before the app's fuses went off lacks. The team is pinned in `lib/desktop.ts`, so an app
re-signed ad hoc or under another team is refused, and `pnpm release` refuses to publish one. Only then does it hand out a token it keeps in memory.
A test copy that `pnpm try` opens has an unsigned window, so a server whose config root is not `~/.claude` also takes a hello from a
process with the same parent as its own, which is `pnpm try`, and never when that parent is launchd. The live server asks for the signature alone.
`desktop/src/hello.ts` adds it as `x-sidecar-desktop` to the requests and websockets of the window's own top frame, so a framed
page, a webview, a popup or a plain browser tab never sends it. A request with the page's `Origin` and no token is not the page,
so a route that demands the page answers 403 and a message route delivers it framed. A token the server did not hand out gets 401
before anything runs, because that is the app after a server restart: the app drops it and says hello again, and
`request` in `shared/api/request.ts` sends a refused write once more. What the main process itself asks, such as stopping every agent on a quit, goes through
`desktop/src/api.ts`, which adds the same `Origin` and token to a write. Editing the installed app or the server's code on disk, and
signing a program of its own with your identity, stay the classifier's, because an agent runs as you. The page's own message, your
reaction in a chat and your decision on a card also carry
`from_plugin: "sidecar-page"`, and a channel note you caused from the page, by a post, a thread reply, a card's Reply or a reaction, carries
`sidecar-channel-user`. The server notes whether a send carried either as it writes it, and
the mod asks for that note at `session.receive` through `POST /api/sessions/:key/sent`, which answers once per send, so
a socket write that names either value, or opens on the marker with no send of Sidecar's behind it, keeps the frame
with its warning and runs no control. A send the server marked as yours the mod submits as your own prompt, `asUser`, so auto
mode weighs it as it weighs what you type at your terminal. One that joins a running turn between two steps approves nothing
there, because auto mode trusts such a prompt only when it starts its own turn. A channel note of yours goes in whole, with the hints that help the agent
answer, and the mod keeps its row as two blocks, the note's words then its hints, a shape it gives no other row, so the chat
draws that row as a note. Whatever else you send from Sidecar draws as yours whatever its words say, because a widget's
prompt sends an agent's text as yours. A relay, an agent's channel note or a message with no page proof stays
a peer message, and mid-turn it keeps the frame with its warning. The server's own notes in your voice, the Desk's handoff and
the note to a lead about a `/spawn`, are not words you typed, so they stay peer messages too.
`sidecar relay` and the channels write to the session's socket with the marker as before,
and a relay from another conversation opens on its name and key, as `Jude 19384d90:` on the first line, or the key alone when
`agents.jsonl` has no name for it. `shared/utils/conversation/relay.ts` holds that line, so the chat draws the row as the agent's,
and `relay --new` puts it on a first prompt too. A relay with no sender, and a `relay --new` with none, opens on `Sidecar:`, because the CLI can't tell your terminal
from an agent that dropped its session.

A change that loosens what can run without asking takes your hand as well: adding an Allow, removing a Deny or an Ask,
`/config` setting the default mode to anything but default, plan or dontAsk, turning on auto mode during plan or Dynamic
workflows, changing `sidecar.url`, Install and Enable on `/plugin`, and Allow always on a permission card when it writes a lasting rule. Anything that tightens stays one press,
so Undo follows the same test, and so does a card's Allow always when all it writes stays in the session, which the server marks
with `isSessionOnly`. A prompt always names what the touch approves, so Allow always on a card the server no longer holds
refuses rather than asking blind. A dismissal takes it too, because it removes conversations: Approve on a dismissal's card
asks once for the whole list after every target is checked again, and only your own terminal, a call with no session, lands
at once. A card's Allow always and a dismissal's Approve are options of an ask, so `POST /api/asks/:id/answer` asks for them,
and your own changes on the settings page ask directly. An agent's `sidecar agent offline`, `stop`, `resume`, `restart`,
`respawn` or `tier` asks directly too, through `POST /api/cli/agent/control`, which knows the caller from its session. The prompt
names the agent, its seat, the act, the conversation, a respawn's or a tier's model and effort and the agent's reason, and on your
touch the server runs what that button of the page runs and writes a line in each channel the conversation sits in, saying
who asked and that you approved. A respawn is only a Domain Lead's, on an Individual Contributor seated in its own domain,
needs a reason and is refused while that member works on a turn, which the server checks before the prompt and again after
your touch, as it checks the presence the other acts need. A Chief of Staff's tier is on any online conversation of its
project: it sends the model and the effort the way the page's picker does, so the conversation keeps its context. A lead's tier runs with
no prompt, because it reaches only the effort of an Individual Contributor of its own team or domain, only as low, medium or high, and ends with the task. Only a seated agent asks, so a call from a conversation with no
role gets 403 and raises nothing, and your own terminal, a call with no session, respawns at once with no prompt and is
refused the other acts. A Chief of Staff's `sidecar agent clean` takes one touch for all the sleeping agents it names, through
`POST /api/cli/agent/clean`, on a prompt that names them and the size of what goes, and your own terminal cleans at once. The routes
that speak or decide as you, an answer, a permission, a decision, a verdict, a reaction, a post as you and a removal, stay
the page's with no prompt. After a no, the same act on the same conversation from the same agent is refused for 5 minutes
with no prompt, whatever reason it gives, a span `SIDECAR_OWNER_HELD_MS` sets. These go through `server/utils/owner.ts`, after the
page check and after the body validates, so a plain request or a broken rule never raises a prompt. It runs `native/owner-check.swift`, built into `.output/native/Sidecar` by `nuxt build`,
so the build needs `swiftc`, which asks with `LAContext`: Touch ID where the Mac has it and the login password where it
doesn't or the touch fails. Only exit 0 writes. Exit 1 is refused, 2 is cancelled, 3 is no login session, 5 is macOS closing
the prompt, and anything else, a missing helper or 60 seconds with no answer refuses too, and the page says which. What asks
and the prompt's words live in `shared/utils/owner-asks.ts`, and the refusals in `server/utils/owner.ts`. One prompt opens at
a time. Allow once stays one press. `SIDECAR_OWNER_CHECK` names the program and `SIDECAR_OWNER_MS` the wait. `Sidecar --check` says whether it could ask, with no
prompt, and the server runs it once at boot and writes the answer to `server.log`, `GET /api/owner` and `sidecar status`,
because a server in a Background session would refuse every touch. This guards the routes and not the files, because an agent runs as the same user and can edit a settings file or
replace the helper, which is an act the classifier can read.

The server holds its port on both `127.0.0.1` and `[::1]`, so no other process can listen on one of them and answer a
client that resolves `localhost` to it.

A call with no `Origin` is allowed, because the CLI, the hooks and the agents have none. A browser leaves it out on an
`<img>` or a `<script>` from another site, so `Sec-Fetch-Site: cross-site` or `same-site` gets 403, and same-site counts
because any page on a `*.localhost` name is same-site with Sidecar. `server/middleware/host.ts` refuses a `Host` outside
those names, `127.0.0.1` and `[::1]` on every route, because a page on a name rebound to this machine asks same-origin and
sends no `Origin`. The terminal's websocket passes neither middleware, so it checks its own `Origin` and refuses a call
with none.

Every page Sidecar frames runs with no origin of its own, so the API refuses whatever its script calls. The chat, a
post, the reader, the four ticket views and Files frame it with `sandbox="allow-scripts allow-forms"` and no
`allow-same-origin`, and every page, SVG or XML document `/artifact/<slug>`, `files/raw` or `/uploads` serves answers
`frame-ancestors 'self'; sandbox allow-scripts allow-forms`, so one opened straight in a window has no origin either. A PDF
keeps no such header, because the sandbox would stop the browser's PDF viewer, and a `fetch` of the raw file ignores it.
`server/utils/framed-page.ts` puts the framed page's agent first in the document, `lib/web/page/framed.ts` bundled at
build by `tools/framed-agent/module.ts`, on every `/artifact/` page and on `files/raw` or `/uploads` when
`?framed=<theme>` asks, so a raw page's source stays as written. The agent gives back what the sandbox took: the app's
theme, no second theme toggle, `localStorage` and `sessionStorage` held in memory, a pinch that zooms the frame, an Esc
that closes the preview, and links.

The reader talks to the page by messages only. `useFramedPage` in `app/composables/frame.ts` reads a message only from
the frame it holds and parses it with `lib/web/page/said.ts`, and it carries the comment pick with its rings and
selections, the page's height, marks, anchors and pending edits, keys, find in page, notebook cells, a fragment link
scrolled into the reader's pane, and Files' zoom and paired scroll. The page's own script can post as its agent, so every
message only moves the reader's own UI, and the two that reach past it, a link and a notebook run, act only on a real
press. A web link opens through the app, and in the preview a local file or Sidecar's own host stays behind Open. A
page still can't reach a relative path through `fetch`, a module script or a font, and it can't show a dialog, open a
popup or download.

Every route answers `frame-ancestors 'self'`, from `routeRules` in `nuxt.config.ts`, because a page that another site frames
would still run in Sidecar's origin, with the API. The desktop app's webview session strips CSP from other sites and
keeps it on Sidecar's own pages. A foreign page can still send a whole tab to `/artifact/<slug>`, where the page's own
header sandboxes it.

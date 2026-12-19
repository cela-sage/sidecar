# Artifacts and their comments

Every page in the artifacts folder lists in the Artifacts face, a `.html`, a `.md`, a `.ipynb` notebook or, in dev mode, a `.canvas`, and
each conversation shows the pages it wrote, read off `~/.claude/artifacts/session-<key>`, the list a
conversation's writes are recorded in. A `.md` that list records under `~/.claude/jobs` is a job's scratch and
never lists. A page that list records for the first time while Sidecar is running gets a toast that opens it. A page carries a comment layer, and a `.md` is commented in Sidecar,
which keeps its threads in one trailing `<!-- rv:seed -->` comment, or in Sidecar's database for a
`.md` outside the folder and for a notebook or an image anywhere. `sidecar comments <slug>` prints the threads
and answers them, and picks up a page's Save from `~/Downloads` when Sidecar is not running.

An open artifact follows its file. Sidecar keeps one watch per open file and draws the page again when
what it renders changes, putting the block that was at the top of the pane back where it was, so Claude
rewriting a plan you are reading leaves you on the same paragraph. A comment written into a page's own seed,
or a write Sidecar made itself, never reloads it.

The list keeps one watch on the whole folder too, so `GET /api/artifacts` reads again only the files that
watch reported, or that a `task.changed` or `artifact.created` names, and never lists the folder on each call.
It and `GET /api/sessions` send an `ETag`, and a read whose `If-None-Match` still matches gets a 304 with no
body, which the app's browser cache answers from what it already holds.

Every artifact sits in the same browser frame. The address island in the middle shows a site's title and
host, or a file's name and folder, and ⌘L edits it: an address or a search opens a site, and `~/…`, `/…` or
`file:///…` opens the file, which Open a URL above the list takes as well. Back, forward and reload show only
for a site, since a file refreshes itself, and ⌘R reads either again. Hovering a link shows where it goes in
the bottom left corner, the path as `~/…` for a file, cut in the middle when it is long so the host and the
file name both stay in view. Resting on a web link for a moment grows that address into a card with the
page's title, description, image and site, read off its head by `/api/web/preview`, which a remote page's
link to this machine never reaches. The open-outside action sends a site to your browser and a file to its own app.

## Canvases

A canvas is still in the making, so Sidecar lists and serves one only with `"dev": true` in
`~/.claude/sidecar/config.json`, and only then does a new conversation learn the format, from `rules/dev.md`.
Without it a `.canvas` stays on disk and nothing shows it.

A `.canvas` is a design of several screens laid out on one surface you pan and zoom, the way a design tool
shows its artboards. The file is a JSON index: a `title`, `boards` keyed by file name with each frame's `x`,
`y`, `w` and `h` and an optional `title`, an `order` from back to front, and `notes`, stickies keyed by id with
`x`, `y`, `text` and an optional `w`, where a `kind` of `title1` draws one as a heading. Each board is a
self-contained `.html` page in the folder of the same name beside the index, so `spring-menu.canvas` keeps its
boards in `spring-menu/`, and a board's relative links reach the other files there.

A pinch or Ctrl and the wheel zooms around the pointer, a swipe or a drag on the empty surface pans, and the
toolbar zooms, fits every board on screen and adds a note. Dragging a board's name or its body moves it, its
corner resizes it, a double click on its name fits it to the screen, and a double click on its body lets you
use the page itself until a click outside it or Escape. A note moves by dragging, edits on a double click, and
goes when it is left empty or deleted. A move, a resize and a note are written back into the index, merged with
what is on disk at that moment, so a board Claude adds meanwhile stays. Boards out of view are not loaded.

The canvas follows its files live: a write to the index redraws the layout, and a write to a board reloads
that board alone. Where only one page fits, as in a chat reply or a channel's thumbnail, a canvas shows its
first board.

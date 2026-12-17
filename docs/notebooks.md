# Notebooks

A `.ipynb` renders as a page: Markdown cells through Sidecar's Markdown, code highlighted, and the outputs
Jupyter would draw, tables, images, text and tracebacks in their colours. A bar above it shows the kernel with
Run all, Interrupt and Restart, and each code cell has its own run button. The first run builds a venv at
`~/.claude/sidecar/python` from `python3` with `jupyter_server` and `ipykernel` in it, which takes about a minute and
needs the network, then starts `jupyter_server` from it on 127.0.0.1 with a random token, and then one kernel per
notebook in the notebook's own folder. The venv is there because Jupyter creates `etc/jupyter` under its Python's
prefix, and on a Mac whose `python3` is Xcode's that is inside Xcode.app, where macOS refuses the write or asks for
App Management. Install what a notebook imports with `~/.claude/sidecar/python/bin/pip install`, or point
`SIDECAR_PYTHON` at a Python of your own that has `jupyter_server` and `ipykernel`. Outputs stream into the page as they arrive, and each finished cell's outputs and count are written back
into the `.ipynb` the way Jupyter saves, so they survive a reload and Claude can read what ran. A failing cell
cancels the cells queued after it. The Jupyter server stops with Sidecar, which ends the kernels' sessions,
signals the server and waits for it to exit, killing it after five seconds if it ignores the signal. It stops itself
after an hour idle if Sidecar died first. In Files a notebook previews without its run buttons.

`sidecar open --artifact localhost:3000/guide`, or any http or https address, opens a live site the same
way: the desktop app shows it as a real page in a webview with the comment layer injected, keeps the Web
artifact in Sidecar's database, and `sidecar comments` answers its threads like a page's. A Web artifact
is a tab, and every Web artifact is a tab of the same browser session. Open a URL always makes a new one, and
inside it links, redirects, forms and the address bar go to any site in place, with back and forward walking
through all of them. Every webview shares one session, so a sign-in, a solved captcha or anything a site stores
carries from one Web artifact to the next, and cookies and storage last across conversations and restarts. Text that isn't an address searches Google, in Open a URL and in the address
bar alike. `sidecar open --artifact <url>` and a link clicked in Sidecar reuse the conversation's
artifact already opened on or showing that address, so Claude opening localhost:3000 every turn doesn't
pile up copies. Each artifact keeps its own back and forward history in its record, so ⌘[ and ⌘]
step through it after a switch or a reload, and ⌘L edits the address. A link clicked in Sidecar opens
there too, a web address as a Web entry and a local file Sidecar can draw, a page, a `.md`, a notebook, an
image, a video, audio or a PDF, as a File entry, which Sidecar's database remembers until you
remove it, so Sidecar serves only files someone opened. A file it cannot draw opens in Files.

A conversation also lists what its turns hand over. The reply that ends Claude's turn lists every web
address it writes outside code as a Web entry, and every path to a file Sidecar can draw, written bare,
in inline code or as a `file://` link from `/` or `~`, as a File entry as if its link were clicked. Narration
along the way never lists, so a rule or a README Claude only reads or edits stays out, and neither do the web
addresses of a reply whose turn searched or fetched the web, since those are its sources. A message of yours
lists its web addresses and the pages in the artifacts folder it names, but no other local file, because a
handover another session writes reads the same as yours and its "read this first" is not for you. Each lands
once per conversation, so an entry you remove stays removed, as the turn ends, whichever conversation is on
screen, with the toast a new page gets, and one said while Sidecar was stopped lands quietly once it is back.

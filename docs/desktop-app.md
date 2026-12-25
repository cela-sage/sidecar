# The desktop app

Sidecar runs only as a small Electron shell around the Nuxt app, packaged to `~/Applications/Sidecar.app`.
A Web artifact is a real top-level page on Chromium, so Gmail, Reddit and anything that refuses framing work,
and the comment layer, the pins and Ask Claude draw over it. Since Electron has no find bar of its
own, ⌘F there turns the title island into one for any artifact, searching the page and its frames, with ↵ or
⌘G for the next match and ⇧↵ or ⇧⌘G for the previous, and a site with its own ⌘F, such as Docs, keeps it. A trackpad pinch magnifies the page the
way Safari does, smoothly and up to five times, without laying it out again, and nothing zooms the app's layout, while a
file preview keeps its own pinch and zoom pill. The sidebar's top row and the head of each pane are the app's title bar, so either drags the
window and a double click there zooms or minimises it as System Settings says, except while an artifact is
fullscreen, since its islands sit over them. The window keeps at least 760 by 560. The traffic lights sit at the left
of the tree's top row, on the room the page reserves for them and reports to the shell, and that room goes while the window is fullscreen, where macOS hides the lights. On first launch the shell copies
your Chrome cookies into its own session, decrypting them with a key it reads from the login Keychain once
(the one macOS prompt you will see), so you arrive signed in to the same accounts as in Chrome.
Re-import Chrome cookies in the View menu reads them again later. The cookies are a copy rather than shared live,
so a session that expires is refreshed by importing again. A site's own sign-in popup, Continue with Google
and the like, opens as a sheet centred over the page with the rest dimmed rather than a separate window,
staying a real child window underneath so the sign-in still completes, though a fresh Google sign-in from
scratch may still be refused inside any embedded browser, with an Open in Chrome item in the View menu as
the escape hatch. A normal quit, ⌘Q or Quit from the menu or the Dock, asks when an agent is online, with Keep running and
quit as the default, Stop all and quit, and Cancel, and it leaves with no question when none is. A logout or a shutdown never
asks, and neither does `pnpm app:install`, which quits the running app by launching it with `--quit`. Force Quit ends the app at
once, since no app can catch SIGKILL, so the agents keep running and Put everyone to sleep, in Settings, stops them. While
they stop, the window shows every one of them and each shuts its eyes once its process is gone, and one that doesn't stop brings the
question back with Quit anyway, Try again and Cancel.
The shell is `desktop/`, its own pnpm package: a checkout builds it on `pnpm app:install`, and a release carries it prebuilt.

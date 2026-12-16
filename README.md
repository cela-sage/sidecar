# Sidecar

**A local app beside a Claude Code conversation, where you read what Claude makes, comment on any block of it and send the notes back.**

It is two things in one plugin. The Nuxt app at the root of this repo is Sidecar itself: the conversations, the Artifacts face with its comment layer, Web artifacts, Review, Files and History. The Claude Code mod in `hooks/` keeps Sidecar on the conversation you are in, keeps the review that Review shows, and tells Claude Sidecar is there.

---

How to install and use it is in [docs/](docs/), one guide per part.

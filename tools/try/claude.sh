#!/bin/sh
# Claude's login lives with the real config, so only a one-off ask goes there, and nothing starts, wakes or stops an agent.
case "$1" in
  -p) exec env -u CLAUDE_CONFIG_DIR -u CLAUDE_BIN "$HOME/.local/bin/claude" "$@" ;;
  --version | mcp | plugin) exec "$HOME/.local/bin/claude" "$@" ;;
esac
exit 1

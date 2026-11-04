#!/bin/sh
input=$(cat)
case $input in
  *'"source":"resume"'* | *'"source": "resume"'*)
    # A resume replays the copy its transcript holds, so only a conversation from before this hook takes one here.
    transcript=$(printf '%s' "$input" | sed -n 's/.*"transcript_path": *"\([^"]*\)".*/\1/p')
    grep -F '"SessionStart' "$transcript" 2>/dev/null | grep -qF 'The sidecar is installed' && exit 0
    ;;
esac
exec cat "$(dirname "$0")/../rules/sidecar.md"

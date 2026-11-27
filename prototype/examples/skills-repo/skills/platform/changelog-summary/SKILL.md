---
name: changelog-summary
description: Summarises the Git history between two tags into a release-notes draft grouped by Conventional Commit type. Use when asked for release notes, a changelog or "what changed since" a version.
license: Apache-2.0
compatibility: Requires git and a POSIX shell
allowed-tools: Bash(git:*) Read
metadata:
  version: "0.3.0"
  author: team-platform
---

# Changelog summary

1. Ask for the two refs if the user did not give them (default: the last tag and `HEAD`).
2. Run `scripts/summarize.sh <from> <to>` in the repository. It only reads Git history.
3. Turn the output into release notes: Features, Fixes, Other. One line per change, newest first.
4. Mention breaking changes (`!` or `BREAKING CHANGE`) at the top.

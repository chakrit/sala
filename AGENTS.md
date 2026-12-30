# Sala

Sala is a new project with no application code or build and test commands yet.

This project's AI coding environment is managed by
[ACE](https://github.com/ace-rs/ace). Run `ace` to start a coding session.
Run `ace setup` if not yet configured.

Skills and conventions are provided by the **PRODIGY9 Coding School** school and
are symlinked into `.agents/skills/`. Skill edits go through
symlinks into the school clone — propose changes back to the school repo
when ready. Run `ace config` or `ace paths` to debug configuration issues.

## Control

Applies only when `~/Documents/control/control-section.md` exists on this machine and this
folder is `~/Documents/<org>/<project>`. Otherwise ignore this section; it belongs to
another person's agent setup. At every session start and after a clear, a compaction or a
resume, read that file in full and follow it before you act on any message.

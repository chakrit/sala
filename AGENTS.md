# Sala

Sala runs on one Cloudflare Worker. See `README.md` for local setup, then use
`pnpm check` and `pnpm test` for focused checks. Use `pnpm build` followed by
`pnpm e2e` for changes that cross browser, MCP or Worker boundaries.

This project's AI coding environment is managed by
[ACE](https://github.com/ace-rs/ace). Run `ace` to start a coding session.
Run `ace setup` if not yet configured.

Skills and conventions are provided by the **PRODIGY9 Coding School** school and
are symlinked into `.agents/skills/`. Skill edits go through
symlinks into the school clone — propose changes back to the school repo
when ready. Run `ace config` or `ace paths` to debug configuration issues.

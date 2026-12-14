# HANDOFF

## Current state (2026-12-14)

- Two mods listed: `prayer-times` (this repo, release `prayer-times-1.1.2`) and `notchnerd` (`7amza-eth/NotchNerd`, `tooling/claude-code-mod`).
- CI runs on every PR. The nightly build fails, and GitHub emails the repo owner, when a mod stops resolving.
- Claude Code is pinned to 2.1.346 in `.claude-code-version`, which both workflows read. The weekly dependency routine bumps it.

## Releasing prayer-times

1. In a PR: bump `version` in `plugins/prayer-times/.claude-plugin/plugin.json` and add a line to the changelog in `plugins/prayer-times/README.md`. CI must pass.
2. After merging, publish a GitHub release (not a draft or pre-release) tagged `prayer-times-<version>`, e.g. `prayer-times-1.1.3`. The `prayer-times-` prefix is how the build finds this mod's release in a repo that could hold several.
3. Publishing the release starts `build.yml`, which pins the marketplace to the new tag. Check the run passed.

## When the nightly build fails

Open the failed run's summary. Each failed mod is listed with the reason and whether its previous entry was kept. Common causes: the repo went private or was renamed, the release was deleted, or `plugin.json` at the release is invalid. If a mod stays broken, move it to `community-mods-removed.json` with a reason.

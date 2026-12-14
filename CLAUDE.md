# CLAUDE.md

A Claude Code marketplace (`mkbuilds`) built from a list of community mods, plus one mod of our own, `prayer-times`. This repo is public.

## Layout

| Path | What it is |
| --- | --- |
| `community-mods.json` | The list of mods. Submissions only change this file. |
| `community-mods-removed.json` | Removed mods and why. |
| `.claude-plugin/marketplace.json` | **Generated** by `scripts/build-marketplace.mjs`. Never edit by hand. |
| `community-mod-stats.json` | **Generated** with the marketplace. |
| `.claude-code-version` | The Claude Code version CI and the build use. |
| `scripts/lib.mjs` | Shared helpers: entry checks, release picking, GitHub reads, marketplace entries. Node 20+, no dependencies. |
| `scripts/build-marketplace.mjs` | Rebuilds the marketplace, pinning each mod to its latest release. |
| `scripts/validate-submission.mjs` | The submission bot's checks and PR comment. |
| `plugins/prayer-times/` | The prayer-times mod. Tests in `tests/`. |

## Workflows

- `ci.yml`: on PRs and pushes to main. Script tests, `claude plugin validate .`, prayer-times tests.
- `build.yml`: nightly, on list changes and on releases. Rebuilds and commits the marketplace. If any mod fails to resolve it keeps the old entry, commits, then fails the run and lists the mods in the run summary.
- `validate.yml`: the submission bot. Runs as `pull_request_target`, so it must never check out or run PR code.

Claude Code's version is pinned in `.claude-code-version`. `ci.yml` and `build.yml` read it, so a bump only changes that file.

## Testing

```bash
node --test scripts/*.test.mjs
claude plugin validate .
claude plugin test plugins/prayer-times
```

Script tests are offline and use inline fixtures. `build-marketplace.mjs` and `validate-submission.mjs` call the GitHub API, so set `GITHUB_TOKEN` to run them, and don't commit the generated files they write.

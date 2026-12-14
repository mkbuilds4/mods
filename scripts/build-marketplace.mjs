// Regenerates .claude-plugin/marketplace.json and community-mod-stats.json from
// community-mods.json. Each mod is pinned to the commit of its latest GitHub release, so only
// released code ever ships, never a branch. Run by .github/workflows/build.yml; never edit
// marketplace.json by hand.
//
// A mod that fails to resolve keeps its previous entry, but the script still exits 1 after
// writing the files and lists the failures in the GitHub run summary, so the nightly run fails
// loudly instead of quietly serving a stale entry.
//
//   GITHUB_TOKEN=… node scripts/build-marketplace.mjs
import { appendFileSync } from "node:fs";
import {
  MARKETPLACE_NAME, marketplaceEntry, readJSON, resolveEntry, writeJSON,
} from "./lib.mjs";

const MARKETPLACE = ".claude-plugin/marketplace.json";
const STATS = "community-mod-stats.json";

const entries = readJSON("community-mods.json");
const removed = new Set(readJSON("community-mods-removed.json", []).map((r) => r.id));
const previous = readJSON(MARKETPLACE, { plugins: [] });
const previousByName = new Map(previous.plugins.map((p) => [p.name, p]));
const previousStats = readJSON(STATS, {});

const plugins = [];
const stats = {};
const failures = [];

for (const entry of entries) {
  if (removed.has(entry.id)) continue;
  try {
    const resolved = await resolveEntry(entry);
    plugins.push(marketplaceEntry(entry, resolved));
    stats[entry.id] = {
      stars: resolved.repo.stargazers_count,
      release: resolved.tag,
      updated: resolved.release.published_at,
    };
    console.log(`ok   ${entry.id} ${resolved.manifest.version} @ ${resolved.tag}`);
  } catch (error) {
    // A transient failure shouldn't drop a mod: keep what was published last time.
    const kept = previousByName.get(entry.id);
    if (kept) {
      plugins.push(kept);
      if (previousStats[entry.id]) stats[entry.id] = previousStats[entry.id];
    }
    const message = `${entry.id}: ${error.message}${kept ? " (kept previous entry)" : " (not published)"}`;
    failures.push(message);
    console.warn(`skip ${message}`);
  }
}

writeJSON(MARKETPLACE, {
  $schema: "https://anthropic.com/claude-code/marketplace.schema.json",
  name: MARKETPLACE_NAME,
  owner: { name: "MK Builds", url: "https://mkbuilds.dev" },
  description: "Claude Code mods for NotchNerd and beyond, by MK Builds and the community. Generated from community-mods.json.",
  plugins,
});
writeJSON(STATS, stats);
console.log(`${plugins.length} mods published, ${failures.length} problem(s).`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = ["## Marketplace build", "", `${plugins.length} mods published, ${failures.length} failed to resolve.`];
  if (failures.length) lines.push("", ...failures.map((f) => `- ${f}`));
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
if (failures.length) process.exitCode = 1;

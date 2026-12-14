// Offline tests for the registry helpers: node --test scripts/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkEntries, choosePublishedRelease, marketplaceEntry } from "./lib.mjs";

const entry = (fields = {}) => ({
  id: "focus-timer",
  name: "Focus Timer",
  author: "Someone",
  description: "A pomodoro timer in the footer.",
  repo: "someone/focus-timer",
  ...fields,
});

const hasError = (errors, text) =>
  assert.ok(errors.some((e) => e.includes(text)), `expected an error with "${text}", got ${JSON.stringify(errors)}`);

test("a well-formed list has no errors", () => {
  assert.deepEqual(checkEntries([entry(), entry({ id: "other", repo: "someone/monorepo", path: "mods/other" })]), []);
});

test("the list must be an array of objects", () => {
  hasError(checkEntries({}), "must be a JSON array");
  hasError(checkEntries([null]), "Entry 1 is not an object");
  hasError(checkEntries([[]]), "Entry 1 is not an object");
});

test("required fields must be non-empty strings", () => {
  const { author, ...noAuthor } = entry();
  hasError(checkEntries([noAuthor]), "missing `author`");
  hasError(checkEntries([entry({ name: "  " })]), "missing `name`");
  hasError(checkEntries([entry({ repo: 7 })]), "missing `repo`");
});

test("unknown fields are rejected", () => {
  hasError(checkEntries([entry({ homepage: "x" })]), "unknown field `homepage`");
});

test("path must be a relative folder inside the repo", () => {
  hasError(checkEntries([entry({ path: "/abs" })]), "`path` must be a relative folder");
  hasError(checkEntries([entry({ path: "a/../b" })]), "`path` must be a relative folder");
  hasError(checkEntries([entry({ path: 3 })]), "`path` must be a relative folder");
});

test("ids are lowercase, hyphenated, short and unique", () => {
  hasError(checkEntries([entry({ id: "Focus_Timer" })]), "`id` must be lowercase");
  hasError(checkEntries([entry({ id: "a".repeat(51) })]), "at most 50 characters");
  hasError(checkEntries([entry(), entry({ repo: "else/where" })]), "the id `focus-timer` is already taken");
});

test("repos look like owner/name and each repo folder is listed once", () => {
  hasError(checkEntries([entry({ repo: "https://github.com/someone/x" })]), "`repo` must look like `owner/name`");
  hasError(checkEntries([entry(), entry({ id: "dup", repo: "Someone/Focus-Timer" })]), "this repo is already listed");
  hasError(checkEntries([entry({ path: "a" }), entry({ id: "dup", path: "a" })]), "this repo folder is already listed");
  assert.deepEqual(checkEntries([entry({ path: "a" }), entry({ id: "b", path: "b" })]), []);
});

test("descriptions are capped", () => {
  hasError(checkEntries([entry({ description: "x".repeat(251) })]), "`description` is 251 characters");
  assert.deepEqual(checkEntries([entry({ description: "x".repeat(250) })]), []);
});

const release = (tag_name, extra = {}) => ({ tag_name, draft: false, prerelease: false, ...extra });

test("release picking skips drafts and pre-releases", () => {
  const releases = [release("2.0.0", { draft: true }), release("1.9.0", { prerelease: true }), release("1.8.0")];
  assert.equal(choosePublishedRelease(releases, "focus-timer").tag_name, "1.8.0");
});

test("release picking prefers the newest tag with the mod's id prefix", () => {
  const releases = [release("other-mod-3.0.0"), release("focus-timer-1.2.0"), release("focus-timer-1.1.0")];
  assert.equal(choosePublishedRelease(releases, "focus-timer").tag_name, "focus-timer-1.2.0");
});

test("release picking falls back to the newest release, or null", () => {
  assert.equal(choosePublishedRelease([release("v2"), release("v1")], "focus-timer").tag_name, "v2");
  assert.equal(choosePublishedRelease([], "focus-timer"), null);
  assert.equal(choosePublishedRelease([release("v1", { draft: true })], "focus-timer"), null);
});

const resolved = (manifest = {}) => ({ tag: "1.2.0", sha: "abc123", manifest: { version: "1.2.0", ...manifest } });

test("a root-level mod is pinned as a github source", () => {
  assert.deepEqual(marketplaceEntry(entry(), resolved()), {
    name: "focus-timer",
    source: { source: "github", repo: "someone/focus-timer", ref: "1.2.0", sha: "abc123" },
    description: "A pomodoro timer in the footer.",
    version: "1.2.0",
    author: { name: "Someone" },
    homepage: "https://github.com/someone/focus-timer",
  });
});

test("a mod in a folder is pinned as a git-subdir source", () => {
  const plugin = marketplaceEntry(entry({ path: "mods/focus" }), resolved());
  assert.deepEqual(plugin.source, {
    source: "git-subdir", url: "https://github.com/someone/focus-timer.git", path: "mods/focus", ref: "1.2.0", sha: "abc123",
  });
  assert.equal(plugin.homepage, "https://github.com/someone/focus-timer/tree/1.2.0/mods/focus");
});

test("category and keywords come from the manifest when present", () => {
  const plugin = marketplaceEntry(entry(), resolved({ category: "productivity", keywords: ["timer"] }));
  assert.equal(plugin.category, "productivity");
  assert.deepEqual(plugin.keywords, ["timer"]);
  const bare = marketplaceEntry(entry(), resolved({ keywords: "timer" }));
  assert.equal("category" in bare, false);
  assert.equal("keywords" in bare, false);
});

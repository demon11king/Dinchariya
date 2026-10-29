import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
assert.deepEqual([...new Set(duplicates)], [], "HTML IDs must be unique");

const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());
assert.ok(inlineScripts.length > 0, "Expected inline application JavaScript");
for (const [index, match] of inlineScripts.entries()) {
  new vm.Script(match[2], { filename: `index.html:inline-script-${index + 1}` });
}

assert.equal(manifest.name, "Dinchariya — Daily Rhythm", "Manifest name should remain stable");
assert.ok(manifest.start_url && manifest.scope, "PWA manifest must define start_url and scope");

const cache = sw.match(/const CACHE\s*=\s*["']([^"']+)["']/)?.[1];
assert.ok(cache, "Service worker must declare a cache version");
assert.ok(html.includes("sw.js"), "App must register the service worker");

const required = [
  ["profile-scoped history", /profileHistoryKey\s*\(/],
  ["account-scoped local storage", /dinchariya-user-/],
  ["strict account history loading", /loadHistoryForAccount\s*\(/],
  ["task deletion tombstones", /DELETED_TASKS_KEY/],
  ["habit merge preserving explicit false", /hasOwnProperty\\.call\\(local,h\\.id/],
  ["scheduled task cloud mapping", /startTime:\s*t\.start_time/],
  ["profile-aware cloud conflict target", /onConflict:\s*["']user_id,profile,day["']/],
  ["bounded backup imports", /5\s*\*\s*1024\s*\*\s*1024/],
  ["backup tombstone export", /deletedTasks/]
];
for (const [label, pattern] of required) {
  assert.match(html, pattern, `Missing core regression guard: ${label}`);
}

console.log(`Dinchariya core checks passed: ${inlineScripts.length} inline script(s), ${ids.length} unique IDs, cache ${cache}, ${required.length} feature guards.`);

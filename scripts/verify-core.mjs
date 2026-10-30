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
  ["habit merge preserving explicit false", /hasOwnProperty/],
  ["scheduled task cloud mapping", /startTime:\s*t\.start_time/],
  ["profile-aware cloud conflict target", /onConflict:\s*["']user_id,profile,day["']/],
  ["bounded backup imports", /5\s*\*\s*1024\s*\*\s*1024/],
  ["backup tombstone export", /deletedTasks/],
  ["sync account/profile guard", /assertSyncIdentity/],
  ["sync rollback is account-scoped", /const sameAccount=!!currentUser/]
];
for (const [label, pattern] of required) {
  assert.match(html, pattern, `Missing core regression guard: ${label}`);
}



function extractArrowValidator(source, name) {
  const marker = `const ${name}=`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Expected validator ${name}`);
  const open = source.indexOf("{", start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "\"" || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) {
      let end = i + 1;
      while (end < source.length && /[A-Za-z0-9_$]/.test(source[end])) end++;
      if (source[end] === ";") end++;
      return source.slice(start, end);
    }
  }
  throw new Error(`Unclosed validator ${name}`);
}

function extractFunction(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Expected function ${name}`);
  const open = source.indexOf("{", start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "\"" || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Unclosed function ${name}`);
}

const mergeSource = extractFunction(html, "mergeHabitHistory");
const mergeContext = { data: {}, HABITS: [{ id: "water" }, { id: "sleep" }] };
vm.runInNewContext(`${mergeSource}; this.mergeHabitHistory = mergeHabitHistory;`, mergeContext);
mergeContext.data["2026-10-29"] = { water: false };
mergeContext.mergeHabitHistory([{ day: "2026-10-29", habits: { water: true, sleep: true } }]);
assert.equal(mergeContext.data["2026-10-29"].water, false, "Explicit local false must beat stale remote true");
assert.equal(mergeContext.data["2026-10-29"].sleep, true, "Remote value should fill a missing local habit");
mergeContext.data["2026-10-29"].water = true;
mergeContext.mergeHabitHistory([{ day: "2026-10-29", habits: { water: false, sleep: false } }]);
assert.equal(mergeContext.data["2026-10-29"].water, true, "Explicit local true must beat stale remote false");

const taskMapperSource = extractFunction(html, "cloudTaskToLocal");
const taskMapperContext = {};
vm.runInNewContext(`${taskMapperSource}; this.cloudTaskToLocal = cloudTaskToLocal;`, taskMapperContext);
const mappedTask = taskMapperContext.cloudTaskToLocal({
  id: "task-1", title: "Study", category: "Study", due_date: "2026-10-30",
  start_time: "18:00", end_time: "19:00", is_done: false,
  created_at: "2026-10-29T10:00:00.000Z", updated_at: "2026-10-29T10:00:00.000Z"
});
assert.equal(mappedTask.startTime, "18:00", "Cloud task start time must survive mapping");
assert.equal(mappedTask.endTime, "19:00", "Cloud task end time must survive mapping");


const scheduleSource = extractFunction(html, "getScheduleStatus");
const scheduleContext = {};
vm.runInNewContext(`${scheduleSource}; this.getScheduleStatus = getScheduleStatus;`, scheduleContext);
const fixedNow = new Date(2026, 9, 29, 18, 30);
assert.equal(scheduleContext.getScheduleStatus("2026-10-29", "19:00", "20:00", false, fixedNow), "Upcoming");
assert.equal(scheduleContext.getScheduleStatus("2026-10-29", "18:00", "19:00", false, fixedNow), "In progress");
assert.equal(scheduleContext.getScheduleStatus("2026-10-29", "17:00", "18:00", false, fixedNow), "Overdue");
assert.equal(scheduleContext.getScheduleStatus("2026-10-28", "19:00", "20:00", false, fixedNow), "Overdue");
assert.equal(scheduleContext.getScheduleStatus("2026-10-30", "08:00", "09:00", false, fixedNow), "Upcoming");
assert.equal(scheduleContext.getScheduleStatus("", "", "", false, fixedNow), "Flexible");
assert.equal(scheduleContext.getScheduleStatus("2026-10-29", "18:00", "19:00", true, fixedNow), "Completed");


const dateValidatorSource = extractArrowValidator(html, "validDate");
const taskValidatorSource = extractArrowValidator(html, "validateTasks");
const routineValidatorSource = extractArrowValidator(html, "validateRoutine");
assert.ok(dateValidatorSource && taskValidatorSource && routineValidatorSource, "Backup validators should be extractable for behavioral tests");
const validatorContext = {};
vm.runInNewContext(`${dateValidatorSource}; ${taskValidatorSource}; ${routineValidatorSource}; this.validDate=validDate; this.validateTasks=validateTasks; this.validateRoutine=validateRoutine;`, validatorContext);
assert.equal(validatorContext.validDate("2024-02-29"), true, "Leap day should be accepted");
assert.equal(validatorContext.validDate("2026-02-29"), false, "Impossible calendar dates should be rejected");
assert.equal(validatorContext.validDate("2026-13-01"), false, "Invalid months should be rejected");
assert.doesNotThrow(() => validatorContext.validateTasks([{ id: "t1", title: "Study", due: "2026-10-30", startTime: "18:00", endTime: "19:00" }]));
assert.throws(() => validatorContext.validateTasks([{ id: "t1", title: "Study" }, { id: "t1", title: "Duplicate" }]), /Duplicate task ID/);
assert.throws(() => validatorContext.validateTasks([{ id: "t2", title: "Study", due: "2026-02-30" }]), /Invalid task date/);
assert.throws(() => validatorContext.validateTasks([{ id: "t3", title: "Study", startTime: "18:00" }]), /Invalid task time range|Scheduled task requires a date/);
assert.doesNotThrow(() => validatorContext.validateRoutine([{ id: "r1", title: "Study", startTime: "18:00", endTime: "19:00" }]));
assert.throws(() => validatorContext.validateRoutine([{ id: "r1", title: "Study", startTime: "19:00", endTime: "18:00" }]), /Invalid routine time/);
assert.throws(() => validatorContext.validateRoutine([{ id: "r1", title: "Study" }, { id: "r1", title: "Duplicate" }]), /Duplicate routine ID/);


const taskEncoderSource = extractFunction(html, "localTaskToCloud");
const taskEncoderContext = {};
vm.runInNewContext(`${taskEncoderSource}; this.localTaskToCloud = localTaskToCloud;`, taskEncoderContext);
const encodedTask = taskEncoderContext.localTaskToCloud({
  id: "task-roundtrip", title: "Study", category: "Study", due: "2026-10-30",
  startTime: "18:00", endTime: "19:00", done: false,
  created: Date.parse("2026-10-29T10:00:00.000Z"),
  updatedAt: Date.parse("2026-10-29T11:00:00.000Z"), completedAt: null
}, "user-a");
assert.equal(encodedTask.user_id, "user-a", "Cloud task payload must carry its authenticated owner");
assert.equal(encodedTask.start_time, "18:00", "Task encoder must preserve start time");
assert.equal(encodedTask.end_time, "19:00", "Task encoder must preserve end time");
assert.equal(encodedTask.deleted_at, null, "Active task payload must not mark the task deleted");
assert.equal(Date.parse(encodedTask.updated_at), Date.parse("2026-10-29T11:00:00.000Z"), "Task encoder must preserve update ordering");

const syncStart = html.indexOf('syncBtn.addEventListener("click",async()=>{');
assert.notEqual(syncStart, -1, "Expected sync handler");
const syncEnd = html.indexOf("// Lightweight progressive disclosure", syncStart);
assert.ok(syncEnd > syncStart, "Expected sync handler boundary");
const syncHandler = html.slice(syncStart, syncEnd);
assert.ok(syncHandler.includes("const syncUserId=currentUser.id,syncScope=localAccountScope,syncProfile=activeProfile"), "Sync must snapshot initiating identity");
assert.ok(syncHandler.includes("const sameAccount=!!currentUser&&currentUser.id===syncUserId&&localAccountScope===syncScope&&activeProfile===syncProfile"), "Sync rollback must be limited to initiating identity");
assert.ok((syncHandler.match(/assertSyncIdentity\(\)/g) || []).length >= 6, "Sync must re-check identity around asynchronous reads and writes");
assert.ok(syncHandler.indexOf("assertSyncIdentity();") < syncHandler.indexOf("mergeHabitHistory(remoteHabits)"), "Identity must be checked before applying remote data locally");


const taskRankSource = extractFunction(html, "getTaskSortRank");
const taskRankContext = { getScheduleStatus: scheduleContext.getScheduleStatus };
vm.runInNewContext(`${taskRankSource}; this.getTaskSortRank=getTaskSortRank;`, taskRankContext);
const sortNow = new Date(2026, 9, 29, 18, 30);
assert.equal(taskRankContext.getTaskSortRank({ due: "2026-10-28", startTime: "18:00", endTime: "19:00" }, sortNow), 0, "Past scheduled tasks must rank overdue");
assert.equal(taskRankContext.getTaskSortRank({ due: "2026-10-29", startTime: "18:00", endTime: "19:00" }, sortNow), 1, "Currently active tasks must rank first among non-overdue tasks");
assert.equal(taskRankContext.getTaskSortRank({ due: "2026-10-29", startTime: "20:00", endTime: "21:00" }, sortNow), 2, "Later tasks today must rank after the active block");
assert.equal(taskRankContext.getTaskSortRank({ due: "2026-10-30", startTime: "08:00", endTime: "09:00" }, sortNow), 3, "Future scheduled tasks must rank after today's work");
assert.equal(taskRankContext.getTaskSortRank({ title: "Flexible task" }, sortNow), 4, "Flexible tasks must follow dated scheduled tasks");
assert.equal(taskRankContext.getTaskSortRank({ due: "2026-10-28", done: true }, sortNow), 5, "Completed tasks must remain last");

const loadTasksSource = extractFunction(html, "loadTasks");
function runLoadTasks(taskRaw, deletedRaw, strict = true) {
  const storage = new Map([["tasks-key", taskRaw], ["deleted-key", deletedRaw]]);
  const context = {
    TASK_KEY: "tasks-key", DELETED_TASKS_KEY: "deleted-key",
    readLocal: key => storage.has(key) ? storage.get(key) : null,
    tasks: [], deletedTasks: {}, lastPersistedTasks: []
  };
  vm.runInNewContext(`${loadTasksSource}; this.loadTasks=loadTasks;`, context);
  context.loadTasks(strict);
  return { tasks: context.tasks, deletedTasks: context.deletedTasks };
}
const tombstoneLoaded = runLoadTasks(
  JSON.stringify([{ id: "keep", title: "Keep me" }, { id: "deleted", title: "Old copy" }]),
  JSON.stringify({ deleted: 1234 })
);
assert.deepEqual(JSON.parse(JSON.stringify(tombstoneLoaded.tasks)), [{ id: "keep", title: "Keep me" }], "Deleted task tombstones must filter stale active copies");
assert.equal(tombstoneLoaded.deletedTasks.deleted, 1234, "Task tombstone timestamp should be retained");
assert.throws(() => runLoadTasks("[]", "{broken"), /JSON|position|property/i, "Strict account load must reject corrupt tombstone JSON");
assert.throws(() => runLoadTasks("[]", JSON.stringify({ bad: "timestamp" })), /Invalid deleted task marker/, "Strict account load must reject malformed tombstone timestamps");

console.log(`Dinchariya core checks passed: ${inlineScripts.length} inline script(s), ${ids.length} unique IDs, cache ${cache}, ${required.length} feature guards.`);

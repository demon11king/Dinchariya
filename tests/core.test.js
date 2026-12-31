import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialState, normalizeState, validateBackup, dateKey, parseDateKey,
  shiftDate, dailyProgress, completionThreshold, dayQualifies,
  calculateStreak, rollingAverage, recentDays, createBackup
} from "../core.js";

const base = () => ({
  habits: [
    { id: "a", name: "Read", note: "" },
    { id: "b", name: "Walk", note: "" },
    { id: "c", name: "Study", note: "" }
  ],
  days: {}
});

test("initial state returns independent habit objects", () => {
  const first = createInitialState();
  first.habits[0].name = "Changed";
  assert.notEqual(createInitialState().habits[0].name, "Changed");
});

test("date keys use local calendar dates and reject impossible dates", () => {
  assert.equal(dateKey(new Date(2026, 0, 2, 12)), "2026-01-02");
  assert.equal(parseDateKey("2024-02-29") instanceof Date, true);
  assert.equal(parseDateKey("2025-02-29"), null);
  assert.equal(parseDateKey("not-a-date"), null);
});

test("date shifting handles month and year boundaries", () => {
  assert.equal(shiftDate("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftDate("2024-02-28", 1), "2024-02-29");
});

test("normalization rejects duplicate IDs, invalid names and unknown completion IDs", () => {
  const duplicate = base();
  duplicate.habits[1].id = "a";
  assert.throws(() => normalizeState(duplicate), /unique/);
  const badName = base();
  badName.habits[0].name = " ";
  assert.throws(() => normalizeState(badName), /names/);
  const unknown = base();
  unknown.days["2026-01-01"] = ["missing"];
  assert.throws(() => normalizeState(unknown), /unknown/);
});

test("normalization rejects invalid dates and malformed day records", () => {
  const invalidDate = base();
  invalidDate.days["2026-02-30"] = [];
  assert.throws(() => normalizeState(invalidDate));
  const invalidValues = base();
  invalidValues.days["2026-01-01"] = "a";
  assert.throws(() => normalizeState(invalidValues));
});

test("backup import requires a supported version and validates all data", () => {
  const state = base();
  const backup = createBackup(state, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(validateBackup(backup), state);
  assert.throws(() => validateBackup({ ...backup, version: 2 }), /version/);
});

test("daily progress ignores no valid habit and reports an empty routine safely", () => {
  const state = base();
  state.days["2026-01-01"] = ["a", "b"];
  assert.deepEqual(dailyProgress(state, "2026-01-01"), { completed: 2, total: 3, percent: 67 });
  assert.deepEqual(dailyProgress({ habits: [], days: {} }, "2026-01-01"), { completed: 0, total: 0, percent: 0 });
});

test("qualification threshold adapts to routines shorter than five habits", () => {
  assert.equal(completionThreshold(0), Infinity);
  assert.equal(completionThreshold(3), 3);
  assert.equal(completionThreshold(7), 5);
  const state = base();
  state.days["2026-01-01"] = ["a", "b", "c"];
  assert.equal(dayQualifies(state, "2026-01-01"), true);
});

test("streak tolerates an unfinished current day but breaks after a missed prior day", () => {
  const state = base();
  state.days["2026-01-03"] = ["a", "b", "c"];
  state.days["2026-01-02"] = ["a", "b", "c"];
  assert.equal(calculateStreak(state, "2026-01-03"), 2);
  assert.equal(calculateStreak(state, "2026-01-04"), 2);
  delete state.days["2026-01-02"];
  assert.equal(calculateStreak(state, "2026-01-04"), 1);
});

test("rolling average uses the requested period including zero-completion days", () => {
  const state = base();
  state.days["2026-01-02"] = ["a", "b", "c"];
  assert.equal(rollingAverage(state, "2026-01-02", 2), 50);
});

test("recent days are ordered oldest to newest", () => {
  const days = recentDays(base(), "2026-01-03", 3);
  assert.deepEqual(days.map(day => day.key), ["2026-01-01", "2026-01-02", "2026-01-03"]);
});

test("period helpers reject unreasonable arguments", () => {
  assert.throws(() => rollingAverage(base(), "2026-01-01", 0), RangeError);
  assert.throws(() => recentDays(base(), "2026-01-01", 0), RangeError);
});

export const STORAGE_KEY = "dinchariya.data.v1";
export const BACKUP_VERSION = 1;
export const MAX_HABITS = 30;
export const MAX_HISTORY_DAYS = 3660;

export const DEFAULT_HABITS = Object.freeze([
  { id: "morning", name: "Start the day mindfully", note: "Get up, freshen up, and take a moment for yourself." },
  { id: "water", name: "Drink enough water", note: "Keep water nearby and stay hydrated." },
  { id: "meals", name: "Eat proper meals", note: "Make time for nourishing meals." },
  { id: "study", name: "Learn or study", note: "Give focused time to something you want to improve." },
  { id: "movement", name: "Move your body", note: "Walk, stretch, exercise, or play." },
  { id: "reset", name: "Reset your space", note: "Spend a few minutes tidying up and planning ahead." },
  { id: "sleep", name: "Get ready for good sleep", note: "Wind down and aim for a consistent bedtime." }
]);

export function dateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) throw new TypeError("A valid date is required.");
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

export function parseDateKey(key) {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function shiftDate(key, amount) {
  const date = parseDateKey(key);
  if (!date || !Number.isInteger(amount)) throw new TypeError("A valid date key and whole-day offset are required.");
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

export function createInitialState() {
  return { habits: DEFAULT_HABITS.map(habit => ({ ...habit })), days: {} };
}

export function normalizeState(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Saved data must be an object.");
  if (!Array.isArray(input.habits) || input.habits.length > MAX_HABITS) throw new TypeError("The habit list is invalid.");
  if (!input.days || typeof input.days !== "object" || Array.isArray(input.days)) throw new TypeError("The completion history is invalid.");

  const ids = new Set();
  const habits = input.habits.map(habit => {
    if (!habit || typeof habit !== "object" || Array.isArray(habit)) throw new TypeError("A habit entry is invalid.");
    const { id, name, note = "" } = habit;
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ids.has(id)) throw new TypeError("Habit IDs must be unique and use letters, numbers, hyphens, or underscores.");
    if (typeof name !== "string" || !name.trim() || name.trim().length > 60) throw new TypeError("Habit names must be between 1 and 60 characters.");
    if (typeof note !== "string" || note.length > 240) throw new TypeError("Habit notes must be 240 characters or fewer.");
    ids.add(id);
    return { id, name: name.trim(), note };
  });

  const dayEntries = Object.entries(input.days);
  if (dayEntries.length > MAX_HISTORY_DAYS) throw new TypeError("The backup contains too many days of history.");
  const days = {};
  for (const [key, completed] of dayEntries) {
    if (!parseDateKey(key) || !Array.isArray(completed) || completed.length > MAX_HABITS) throw new TypeError("A daily completion entry is invalid.");
    if (completed.some(id => typeof id !== "string" || !ids.has(id)) || new Set(completed).size !== completed.length) {
      throw new TypeError("A completion references an unknown or duplicate habit.");
    }
    days[key] = [...completed];
  }
  return { habits, days };
}

export function validateBackup(input) {
  if (!input || typeof input !== "object" || input.version !== BACKUP_VERSION) {
    throw new TypeError("This backup version is not supported.");
  }
  return normalizeState(input);
}

export function completedCount(state, key) {
  const completed = new Set(state.days[key] || []);
  return state.habits.reduce((count, habit) => count + Number(completed.has(habit.id)), 0);
}

export function completionThreshold(habitCount) {
  return habitCount > 0 ? Math.min(5, habitCount) : Infinity;
}

export function dayQualifies(state, key) {
  return completedCount(state, key) >= completionThreshold(state.habits.length);
}

export function dailyProgress(state, key) {
  const total = state.habits.length;
  const completed = completedCount(state, key);
  return { completed, total, percent: total ? Math.round(completed / total * 100) : 0 };
}

export function calculateStreak(state, today = dateKey()) {
  if (!state.habits.length) return 0;
  let streak = 0;
  let cursor = today;
  // An unfinished current day does not erase a streak until the day ends.
  if (!dayQualifies(state, cursor)) cursor = shiftDate(cursor, -1);
  for (let index = 0; index < MAX_HISTORY_DAYS; index += 1) {
    if (!dayQualifies(state, cursor)) break;
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

export function rollingAverage(state, today = dateKey(), days = 7) {
  if (!Number.isInteger(days) || days < 1 || days > 366) throw new RangeError("The period must be between 1 and 366 days.");
  if (!state.habits.length) return 0;
  let sum = 0;
  for (let offset = 0; offset < days; offset += 1) {
    const key = shiftDate(today, -offset);
    sum += dailyProgress(state, key).percent;
  }
  return Math.round(sum / days);
}

export function recentDays(state, today = dateKey(), count = 7) {
  if (!Number.isInteger(count) || count < 1 || count > 366) throw new RangeError("The number of days must be between 1 and 366.");
  return Array.from({ length: count }, (_, index) => {
    const key = shiftDate(today, index - count + 1);
    return { key, ...dailyProgress(state, key), qualifies: dayQualifies(state, key) };
  });
}

export function createBackup(state, exportedAt = new Date().toISOString()) {
  return { version: BACKUP_VERSION, exportedAt, ...normalizeState(state) };
}

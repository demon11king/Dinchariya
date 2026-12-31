import {
  STORAGE_KEY, createInitialState, normalizeState, validateBackup, dateKey,
  dailyProgress, calculateStreak, rollingAverage, recentDays, createBackup
} from "./core.js";

const $ = id => document.getElementById(id);
const today = () => dateKey(new Date());
let state = loadState();
let toastTimer;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : createInitialState();
  } catch (error) {
    console.warn("Dinchariya could not read saved data:", error);
    showToast("Saved data could not be read. A fresh routine is ready.");
    return createInitialState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Dinchariya could not save data:", error);
    showToast("Could not save. Check your browser storage settings.");
    return false;
  }
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function render() {
  const key = today();
  const progress = dailyProgress(state, key);
  $("todayLabel").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric"
  }).format(new Date());
  $("greeting").textContent = progress.total && progress.percent === 100
    ? "You showed up for yourself." : "One step at a time.";
  $("completedCount").textContent = progress.completed + "/" + progress.total;
  $("progressPercent").textContent = progress.percent + "%";
  $("progressLabel").textContent = progress.total === 0
    ? "Add a habit to begin."
    : progress.percent === 100 ? "All done for today. Nice work."
    : progress.completed ? progress.completed + " habit(s) completed. Keep going at your pace."
    : "A fresh page. Pick one thing to start.";
  $("progressFill").style.width = progress.percent + "%";
  $("progressBar").setAttribute("aria-valuenow", String(progress.percent));
  $("averageCount").textContent = rollingAverage(state, key, 7) + "%";
  const streak = calculateStreak(state, key);
  $("streakCount").textContent = streak + " " + (streak === 1 ? "day" : "days");
  renderHabits(key);
  renderHistory(key);
  renderEditor();
}

function renderHabits(key) {
  const root = $("habitList");
  root.replaceChildren();
  if (!state.habits.length) {
    root.append(makeElement("p", "sub", "Your list is empty. Add a habit below when you're ready."));
    return;
  }
  const completed = new Set(state.days[key] || []);
  state.habits.forEach(habit => {
    const row = makeElement("div", "habit");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = "habit-" + habit.id;
    checkbox.checked = completed.has(habit.id);
    checkbox.addEventListener("change", () => toggleHabit(habit.id, checkbox.checked));
    const label = document.createElement("label");
    label.htmlFor = checkbox.id;
    label.append(makeElement("span", "habit-name", habit.name));
    if (habit.note) label.append(makeElement("span", "habit-note", habit.note));
    row.append(checkbox, label);
    root.append(row);
  });
}

function renderHistory(key) {
  const root = $("history");
  root.replaceChildren();
  const formatter = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  recentDays(state, key, 7).forEach(dayData => {
    const day = makeElement("div", "day" + (dayData.qualifies ? " done" : "") + (dayData.key === key ? " today" : ""));
    day.setAttribute("aria-label", dayData.key + ": " + dayData.completed + " of " + dayData.total + " habits completed");
    day.append(
      makeElement("strong", "", dayData.completed + "/" + dayData.total),
      makeElement("span", "", formatter.format(new Date(dayData.key + "T12:00:00")))
    );
    root.append(day);
  });
}

function renderEditor() {
  const root = $("habitEditor");
  root.replaceChildren();
  state.habits.forEach(habit => {
    const row = makeElement("div", "editor-row");
    row.style.margin = "8px 0";
    const input = document.createElement("input");
    input.className = "field";
    input.maxLength = 60;
    input.value = habit.name;
    input.setAttribute("aria-label", "Habit name");
    input.addEventListener("change", () => {
      const name = input.value.trim();
      if (!name) return showToast("A habit needs a name.");
      habit.name = name;
      saveState();
      render();
    });
    const remove = makeElement("button", "button danger", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      if (!window.confirm("Remove this habit and its completion history?")) return;
      state.habits = state.habits.filter(item => item.id !== habit.id);
      Object.keys(state.days).forEach(day => {
        state.days[day] = state.days[day].filter(id => id !== habit.id);
      });
      saveState();
      render();
    });
    row.append(input, remove);
    root.append(row);
  });
}

function toggleHabit(id, checked) {
  const key = today();
  const completed = new Set(state.days[key] || []);
  checked ? completed.add(id) : completed.delete(id);
  state.days[key] = [...completed];
  if (saveState()) render();
}

$("toggleEditor").addEventListener("click", () => {
  const open = $("editor").classList.toggle("hidden");
  $("toggleEditor").textContent = open ? "Done" : "Edit habits";
  $("toggleEditor").setAttribute("aria-expanded", String(open));
});

$("addHabit").addEventListener("click", () => {
  const name = $("newHabit").value.trim();
  if (!name) return showToast("Enter a habit name first.");
  if (name.length > 60) return showToast("Habit names can be up to 60 characters.");
  if (state.habits.length >= 30) return showToast("You can add up to 30 habits.");
  const id = "custom-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  state.habits.push({ id, name, note: "" });
  $("newHabit").value = "";
  if (saveState()) { render(); showToast("Habit added."); }
});

$("newHabit").addEventListener("keydown", event => {
  if (event.key === "Enter") $("addHabit").click();
});

$("exportBtn").addEventListener("click", () => {
  const backup = createBackup(state);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "dinchariya-backup-" + today() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Backup exported.");
});

$("importBtn").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new TypeError("Backup file is larger than 2 MB.");
    const backup = validateBackup(JSON.parse(await file.text()));
    if (!window.confirm("Importing replaces your current habits and history. Continue?")) return;
    state = backup;
    if (saveState()) { render(); showToast("Backup imported."); }
  } catch (error) {
    showToast(error instanceof SyntaxError ? "That file is not valid JSON." : error.message || "That backup is invalid.");
  } finally {
    event.target.value = "";
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.warn("Offline support could not be enabled:", error);
    });
  });
}

render();

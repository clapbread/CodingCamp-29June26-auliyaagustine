# Design Document — Todo Life Dashboard

## Overview

The **Todo Life Dashboard** is a zero-dependency, single-page productivity application delivered as a static
`index.html` that can be opened directly in any modern browser. There is no server, no build step, no framework,
and no runtime package manager. All logic lives in one JavaScript file (`js/app.js`) and all styles in one CSS
file (`css/style.css`).

The four primary widgets — Greeting, Focus Timer, To-Do List, and Quick Links — are rendered into a fixed HTML
shell. A global theme toggle switches between Light and Dark colour schemes. Every piece of mutable state
(user name, tasks, links, timer duration, sort preference, theme) is persisted to `localStorage` so the
dashboard survives page refreshes with no data loss.

### Design Goals

- **Simplicity**: No abstractions beyond what the problem needs. Plain DOM APIs, `setInterval`, `localStorage`.
- **Correctness**: Each widget is driven by a pure state object; side effects (DOM writes, localStorage writes)
  are isolated to dedicated render and persist functions.
- **Resilience**: Every `localStorage` read/write is wrapped in `try/catch`; failures degrade silently.
- **Performance**: All UI responses happen synchronously in the event loop — no async paths for local data.

---

## Architecture

### High-Level Structure

```
index.html          ← HTML shell; all widget markup is static
css/
  style.css         ← All visual styles; light/dark via CSS custom properties
js/
  app.js            ← All application logic (single file, ~600–800 LOC)
```

### Execution Model

```
Browser loads index.html
  └─ Parses DOM (static HTML widgets already in place)
  └─ Loads css/style.css
  └─ Loads js/app.js (deferred — runs after DOM is ready)
       └─ DOMContentLoaded fires
            ├─ loadState()         — read all keys from localStorage
            ├─ initGreeting()      — start 1-second clock interval
            ├─ initTimer()         — set up timer state, bind controls
            ├─ initTodo()          — render task list, bind controls
            ├─ initLinks()         — render link list, bind controls
            └─ initTheme()         — apply saved/default theme
```

All inter-widget communication happens through the shared `AppState` object. There is no event bus; widgets
read from and write to `AppState` directly, then call their own render function to sync the DOM.

### Module Boundaries (within the single JS file)

Although everything lives in `app.js`, logical sections are clearly delimited by comment blocks:

| Section | Responsibilities |
|---|---|
| `STATE` | `AppState` object definition and defaults |
| `STORAGE` | `loadState()`, `saveKey()` helpers |
| `GREETING` | Clock formatting, greeting logic, name persistence |
| `TIMER` | Countdown engine, control state machine |
| `TODO` | Task CRUD, validation, duplicate check, sort |
| `LINKS` | Link CRUD, URL validation |
| `THEME` | Toggle, CSS class application |
| `INIT` | `DOMContentLoaded` bootstrap |

---

## Components and Interfaces

### Component Diagram

```mermaid
graph TD
    HTML[index.html<br/>Static Shell]
    CSS[css/style.css<br/>Themes + Layout]
    JS[js/app.js]

    HTML --> CSS
    HTML --> JS

    JS --> GW[Greeting Widget]
    JS --> FT[Focus Timer]
    JS --> TL[To-Do List]
    JS --> QL[Quick Links]
    JS --> TH[Theme Toggle]
    JS --> LS[(localStorage)]

    GW -->|reads/writes| LS
    FT -->|reads/writes| LS
    TL -->|reads/writes| LS
    QL -->|reads/writes| LS
    TH -->|reads/writes| LS
```

### Greeting Widget

**HTML elements (static)**
- `#greeting-text` — `<h1>` for the greeting phrase + name
- `#clock` — `<span>` for HH:MM
- `#date` — `<span>` for "DayOfWeek, DD Month YYYY"
- `#name-input` — `<input type="text" maxlength="50">`
- `#name-save` — `<button>` Save

**Public functions**
```
initGreeting()          → void   // called once at startup
renderGreeting()        → void   // updates DOM from AppState
formatTime(date)        → string // "HH:MM"
formatDate(date)        → string // "Monday, 30 June 2025"
getGreeting(hour)       → string // "Good Morning" | "Good Afternoon" | …
buildGreetingText()     → string // greeting + optional name suffix
```

### Focus Timer

**HTML elements (static)**
- `#timer-display` — `<span>` "MM:SS"
- `#timer-start` — `<button>` Start
- `#timer-stop` — `<button>` Stop
- `#timer-reset` — `<button>` Reset
- `#duration-input` — `<input type="number" min="1" max="120">`
- `#duration-save` — `<button>` Set
- `#duration-error` — `<span>` validation message

**Public functions**
```
initTimer()             → void
renderTimer()           → void   // display + button states
tickTimer()             → void   // called by setInterval every 1000ms
startTimer()            → void
stopTimer()             → void
resetTimer()            → void
saveDuration(n)         → void
validateDuration(n)     → boolean
formatTimerDisplay(s)   → string // seconds → "MM:SS"
```

**Timer state machine**
```
         ┌─────────┐
    ───►  │ STOPPED │ ◄──── Reset (any state)
         └────┬────┘
         Start│
         ┌────▼────┐
         │ RUNNING │
         └────┬────┘
          Stop│
         ┌────▼────┐
         │ PAUSED  │
         └────┬────┘
         Start│
         Back to RUNNING
              │
         (tick reaches 0)
         ┌────▼─────┐
         │ COMPLETED│
         └──────────┘
```

### To-Do List

**HTML elements (static container, dynamic children)**
- `#todo-input` — `<input type="text" maxlength="500">`
- `#todo-add` — `<button>` Add
- `#todo-error` — `<span>` validation / duplicate message
- `#todo-sort` — `<select>` sort options
- `#task-list` — `<ul>` dynamically populated

**Each task `<li>` is constructed by `renderTaskItem(task)` and contains:**
- A `<span>` for the description (or an `<input>` in edit mode)
- `<button>` Complete toggle (checkbox-style)
- `<button>` Edit
- `<button>` Delete
- `<span>` inline edit error (hidden unless edit validation fails)

**Public functions**
```
initTodo()                         → void
renderTodoList()                   → void  // full re-render of #task-list
renderTaskItem(task)               → HTMLElement
addTask(description)               → void
deleteTask(id)                     → void
toggleComplete(id)                 → void
startEdit(id)                      → void
saveEdit(id, newDesc)              → void
cancelEdit(id)                     → void
validateTaskDescription(s)         → { valid: boolean, message: string }
isDuplicate(desc, tasks, excludeId)→ boolean
sortTasks(tasks, option)           → Task[]
```

### Quick Links

**HTML elements**
- `#link-label-input` — `<input type="text" maxlength="30">`
- `#link-url-input` — `<input type="url">`
- `#link-add` — `<button>` Add Link
- `#link-error` — `<span>` validation message
- `#link-list` — `<div>` dynamically populated with `<button>` elements

**Public functions**
```
initLinks()              → void
renderLinkList()         → void
addLink(label, url)      → void
deleteLink(id)           → void
validateLink(label, url) → { valid: boolean, message: string }
openLink(url)            → void  // window.open(url, '_blank')
```

### Theme Toggle

**HTML elements**
- `#theme-toggle` — `<button>` (icon or text, toggles aria-pressed)

**Public functions**
```
initTheme()     → void
applyTheme(t)   → void  // sets data-theme attribute on <html>
toggleTheme()   → void
```

CSS uses `[data-theme="dark"]` selector on `<html>` to activate dark palette.

---

## Data Models

### AppState Object

`AppState` is a plain JavaScript object that serves as the single source of truth for all runtime state.
It is never exposed as a global; it is declared with `const` inside the IIFE/module scope of `app.js`.

```js
const AppState = {
  // Greeting
  userName: '',                  // string, trimmed, max 50 chars; '' means no name

  // Timer
  pomodoroDuration: 25,          // integer, 1–120 (minutes)
  timerRemaining: 1500,          // integer (seconds); derived from pomodoroDuration on init/reset
  timerState: 'STOPPED',         // 'STOPPED' | 'RUNNING' | 'PAUSED' | 'COMPLETED'
  timerIntervalId: null,         // return value of setInterval; null when not running

  // Tasks
  tasks: [],                     // Task[]
  sortOption: 'newest',          // 'newest' | 'oldest' | 'alpha'
  editingTaskId: null,           // string | null; id of task currently in edit mode

  // Links
  links: [],                     // Link[]

  // Theme
  theme: 'light',                // 'light' | 'dark'
};
```

### Task Object

```js
{
  id:          string,   // crypto.randomUUID() or Date.now().toString() fallback
  description: string,   // 1–500 chars, trimmed
  completed:   boolean,  // false on creation
  createdAt:   number,   // Date.now() — used for date-based sort
}
```

### Link Object

```js
{
  id:    string,   // crypto.randomUUID() or Date.now().toString() fallback
  label: string,   // 1–30 chars, trimmed
  url:   string,   // must start with 'http://' or 'https://'
}
```

### ID Generation

```js
function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older Safari / file:// quirks
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
```

---

## localStorage Schema

All data is stored under namespaced keys to avoid conflicts with other apps sharing the same origin.

| Key | Type | Value |
|-----|------|-------|
| `tld_userName` | `string` | Display name (empty string if cleared) |
| `tld_pomodoroDuration` | `string` (number) | Serialised integer 1–120 |
| `tld_tasks` | `string` (JSON) | `JSON.stringify(Task[])` |
| `tld_sortOption` | `string` | `'newest'` \| `'oldest'` \| `'alpha'` |
| `tld_links` | `string` (JSON) | `JSON.stringify(Link[])` |
| `tld_theme` | `string` | `'light'` \| `'dark'` |

### Storage Helpers

```js
function saveKey(key, value) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch (_) {
    // Quota exceeded or storage unavailable — silently ignore
  }
}

function loadKey(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw;
  } catch (_) {
    return fallback;
  }
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}
```

### loadState() — Full Bootstrap Read

```js
function loadState() {
  AppState.userName          = loadKey('tld_userName', '');
  AppState.pomodoroDuration  = parseInt(loadKey('tld_pomodoroDuration', '25'), 10) || 25;
  AppState.timerRemaining    = AppState.pomodoroDuration * 60;
  AppState.tasks             = loadJSON('tld_tasks', []);
  AppState.sortOption        = loadKey('tld_sortOption', 'newest');
  AppState.links             = loadJSON('tld_links', []);
  AppState.theme             = loadKey('tld_theme', 'light');
}
```

---

## UI Layout

### Page Layout

The page is a responsive two-column grid on wide viewports (≥ 768 px), collapsing to a single column on narrow
viewports. The top band spans the full width and holds the Greeting Widget and the Theme Toggle button.

```
┌──────────────────────────────────────────────────────────┐
│  GREETING WIDGET                         [☀ / 🌙 Toggle] │
│  "Good Morning, Alex"    HH:MM                           │
│  "Monday, 30 June 2025"                                  │
├─────────────────────────────┬────────────────────────────┤
│  FOCUS TIMER                │  QUICK LINKS               │
│  ┌──────────────────────┐   │  [Label] [URL]  [Add Link] │
│  │      24:59           │   │  ┌────────────────────────┐│
│  └──────────────────────┘   │  │ 🔗 GitHub       [✕]    ││
│  [Start] [Stop] [Reset]     │  │ 🔗 Docs         [✕]    ││
│  Duration: [25] [Set]       │  └────────────────────────┘│
├─────────────────────────────┴────────────────────────────┤
│  TO-DO LIST                                               │
│  [Task description ……………………………………………]  [Add]            │
│  Sort: [Newest ▾]                                        │
│  ┌────────────────────────────────────────────────────┐  │
│  │ ○  Buy groceries                    [Edit] [✕]    │  │
│  │ ✓  Read chapter 3            [Edit] [✕]           │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

### CSS Architecture

Styles are organised in `css/style.css` using CSS custom properties for theming:

```css
:root {
  /* Light theme tokens */
  --bg-primary:      #ffffff;
  --bg-secondary:    #f5f5f5;
  --text-primary:    #1a1a1a;
  --text-secondary:  #555555;
  --accent:          #4f6ef7;
  --border:          #dddddd;
  --shadow:          rgba(0,0,0,0.08);
  --danger:          #e53e3e;
  --success:         #38a169;
}

[data-theme="dark"] {
  --bg-primary:      #1a1a2e;
  --bg-secondary:    #16213e;
  --text-primary:    #e8e8e8;
  --text-secondary:  #aaaaaa;
  --accent:          #7b8ff7;
  --border:          #333355;
  --shadow:          rgba(0,0,0,0.4);
  --danger:          #fc8181;
  --success:         #68d391;
}
```

The `data-theme` attribute is toggled on `<html>`. All components reference only CSS custom properties, so
switching themes requires no JS DOM walk — a single attribute change updates the entire page through the
cascade.

### Responsive Breakpoints

| Breakpoint | Layout |
|------------|--------|
| `< 768px`  | Single column, widgets stack vertically |
| `≥ 768px`  | Two-column grid: Timer + Links (top row), Todo (full-width bottom row) |
| `≥ 1200px` | Constrained max-width centred; wider gutter padding |

---

## State Management

### Principle: State → Render

Every mutation follows the same pattern:
1. Validate input (pure check, no side effects)
2. Mutate `AppState` in-place
3. Call the widget's `render*()` function to sync the DOM
4. Call `saveKey()` / `saveJSON()` to persist the relevant key

No direct DOM mutations happen outside of the `render*()` functions. This keeps logic testable in isolation.

### Event Flow: Adding a Task

```
User types in #todo-input and clicks #todo-add
  │
  ▼
addTask(inputValue)
  ├─ validateTaskDescription(desc)  → if invalid: show #todo-error, return
  ├─ isDuplicate(desc, tasks, null) → if true: show #todo-error with conflict, return
  ├─ AppState.tasks.unshift({ id, description, completed: false, createdAt: Date.now() })
  ├─ saveKey('tld_tasks', AppState.tasks)
  ├─ renderTodoList()
  └─ clear #todo-input, focus #todo-input
```

### Event Flow: Timer Tick

```
setInterval fires every 1000ms (only when timerState === 'RUNNING')
  │
  ▼
tickTimer()
  ├─ AppState.timerRemaining -= 1
  ├─ if (timerRemaining > 0):
  │     renderTimer()
  └─ if (timerRemaining <= 0):
        AppState.timerState = 'COMPLETED'
        clearInterval(AppState.timerIntervalId)
        AppState.timerIntervalId = null
        renderTimer()
        notifyUser()   // Notification API → audio fallback
```

### Event Flow: Saving a New Pomodoro Duration

```
User changes #duration-input and clicks #duration-save
  │
  ▼
saveDuration(inputValue)
  ├─ n = parseInt(inputValue, 10)
  ├─ validateDuration(n)  → if invalid: show #duration-error, return
  ├─ if (timerState === 'RUNNING'): stopTimer()
  ├─ AppState.pomodoroDuration = n
  ├─ AppState.timerRemaining   = n * 60
  ├─ AppState.timerState       = 'STOPPED'
  ├─ saveKey('tld_pomodoroDuration', n)
  └─ renderTimer()
```

### Event Flow: Edit Task

```
User clicks [Edit] on a task
  │
  ▼
startEdit(taskId)
  ├─ AppState.editingTaskId = taskId
  └─ renderTodoList()      // renders task in edit mode (input pre-filled)

User modifies inline input and clicks [Save]
  │
  ▼
saveEdit(taskId, newDesc)
  ├─ validateTaskDescription(newDesc)        → if invalid: show inline error, return
  ├─ isDuplicate(newDesc, tasks, taskId)     → if true: show inline error, return
  ├─ find task by id, set task.description = newDesc.trim()
  ├─ AppState.editingTaskId = null
  ├─ saveKey('tld_tasks', AppState.tasks)
  └─ renderTodoList()

User clicks [Cancel]
  │
  ▼
cancelEdit(taskId)
  ├─ AppState.editingTaskId = null
  └─ renderTodoList()
```

---

## Algorithms

### Greeting Selection (getGreeting)

```js
function getGreeting(hour) {
  if (hour >= 5  && hour <= 11) return 'Good Morning';
  if (hour >= 12 && hour <= 17) return 'Good Afternoon';
  if (hour >= 18 && hour <= 21) return 'Good Evening';
  return 'Good Night';  // 22–23 and 0–4
}
```

The hour is sourced from `new Date().getHours()`, which returns a value in [0, 23].
The greeting is recomputed once per minute (on the same `setInterval` tick as the clock update).

### Time Formatting

```js
function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function formatDate(date) {
  return date.toLocaleDateString('en-GB', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
  });
  // Produces: "Monday, 30 June 2025"
}
```

### Timer Display Formatting

```js
function formatTimerDisplay(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
```

### Duplicate Detection

```js
function isDuplicate(description, tasks, excludeId = null) {
  const normalised = description.trim().toLowerCase();
  return tasks.some(task =>
    task.id !== excludeId &&
    !task.completed &&
    task.description.trim().toLowerCase() === normalised
  );
}
```

- `excludeId` is `null` for new tasks and set to the editing task's id during edits.
- Only incomplete tasks are checked (completed tasks are allowed to share descriptions).

### Task Sorting

```js
function sortTasks(tasks, option) {
  const copy = [...tasks]; // never mutate AppState.tasks directly
  switch (option) {
    case 'newest':
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case 'oldest':
      return copy.sort((a, b) => a.createdAt - b.createdAt);
    case 'alpha':
      return copy.sort((a, b) =>
        a.description.toLowerCase().localeCompare(b.description.toLowerCase())
      );
    default:
      return copy;
  }
}
```

The sort is applied at render time only — `AppState.tasks` always stores tasks in insertion order. The sort
preference is persisted, but the authoritative order is always `createdAt` or derived on demand.

### URL Validation

```js
function isValidUrl(url) {
  return url.startsWith('http://') || url.startsWith('https://');
}
```

No full URL parsing is attempted (avoids try/catch on `new URL()` for file:// origins). The requirement
specifies only the protocol prefix check, so this is sufficient.

### Notification with Audio Fallback

```js
function notifyUser() {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('Focus Timer', { body: 'Time is up! Take a break.' });
  } else {
    playAlertSound(); // Oscillator via Web Audio API or <audio> element beep
  }
}

function playAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch (_) {
    // Audio unavailable in this context — silent fallback
  }
}
```

Notification permission is requested on first timer start via `Notification.requestPermission()`.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system —
essentially, a formal statement about what the system should do. Properties serve as the bridge between
human-readable specifications and machine-verifiable correctness guarantees.*

**Property Reflection notes (redundancy eliminated before writing):**

- Requirements 1.4–1.7 (four separate greeting-by-hour rules) are combined into one property because they
  all test the same pure `getGreeting(hour)` function with a complete, non-overlapping partition of [0..23].
- Requirements 3.7, 3.8, 3.9 (control enable/disable rules for each timer state) are combined into one
  property that covers the full state machine.
- Requirements 6.1 and 6.3 (duplicate check for add vs. edit) are combined into one property on
  `isDuplicate(desc, tasks, excludeId)` since the `excludeId` parameter is the only differentiator.

---

### Property 1: Time display always matches HH:MM format

*For any* `Date` object, `formatTime(date)` SHALL return a string of exactly five characters matching the
pattern `\d{2}:\d{2}`, where the hour is zero-padded to two digits and the minute is zero-padded to two
digits.

**Validates: Requirements 1.2**

---

### Property 2: Date display always matches the normative format

*For any* `Date` object, `formatDate(date)` SHALL return a string containing the full weekday name, a
two-digit day, a full month name, and a four-digit year, matching the pattern
`"Weekday, DD Month YYYY"` (e.g., `"Monday, 30 June 2025"`).

**Validates: Requirements 1.3**

---

### Property 3: Greeting selection partitions all hours correctly

*For any* integer `hour` in `[0, 23]`, `getGreeting(hour)` SHALL return:
- `"Good Morning"` if `hour ∈ [5, 11]`
- `"Good Afternoon"` if `hour ∈ [12, 17]`
- `"Good Evening"` if `hour ∈ [18, 21]`
- `"Good Night"` if `hour ∈ [0, 4] ∪ [22, 23]`

Every hour maps to exactly one greeting (the ranges are exhaustive and mutually exclusive).

**Validates: Requirements 1.4, 1.5, 1.6, 1.7**

---

### Property 4: Greeting with name appends correctly

*For any* non-empty name string `n` and any greeting string `g`, `buildGreetingText(g, n)` SHALL return
the string `g + ", " + n` (e.g., `"Good Morning, Alex"`). For any empty or whitespace-only name, it SHALL
return `g` with no suffix.

**Validates: Requirements 2.2, 2.5**

---

### Property 5: Name persistence round-trip

*For any* string `n` (including the empty string), calling `saveName(n)` followed immediately by `loadName()`
SHALL return a value logically equal to `n` (empty string if `n` was whitespace-only after trimming).

**Validates: Requirements 2.3, 2.4**

---

### Property 6: Timer display always matches MM:SS format

*For any* integer `s` in `[0, 7200]` (covering durations up to 120 minutes), `formatTimerDisplay(s)` SHALL
return a string of exactly five characters matching `\d{2}:\d{2}`, where the minutes component equals
`Math.floor(s / 60)` zero-padded and the seconds component equals `s % 60` zero-padded.

**Validates: Requirements 3.6**

---

### Property 7: Timer countdown decrements correctly and never underflows

*For any* initial remaining time `t > 0`, a single `tickTimer()` call SHALL reduce `timerRemaining` by
exactly 1. `timerRemaining` SHALL never become negative — when `timerRemaining` reaches 0, the timer
transitions to `COMPLETED` and no further decrements occur.

**Validates: Requirements 3.2, 3.5**

---

### Property 8: Timer reset always returns to stopped state with correct duration

*For any* timer state (`RUNNING`, `PAUSED`, `COMPLETED`, or `STOPPED`) and *for any* valid
`pomodoroDuration` in `[1, 120]`, calling `resetTimer()` SHALL set `timerState` to `STOPPED` and
`timerRemaining` to `pomodoroDuration * 60`.

**Validates: Requirements 3.4**

---

### Property 9: Timer button configuration is consistent with timer state

*For any* timer state value, the enabled/disabled configuration of the Start, Stop, and Reset buttons SHALL
match the state machine rules:

| State       | Start  | Stop   | Reset  |
|-------------|--------|--------|--------|
| STOPPED     | enabled | disabled | enabled |
| RUNNING     | disabled | enabled | enabled |
| PAUSED      | enabled | disabled | enabled |
| COMPLETED   | disabled | disabled | enabled |

**Validates: Requirements 3.7, 3.8, 3.9**

---

### Property 10: Duration validation rejects out-of-range values

*For any* integer `n` not in `[1, 120]`, `validateDuration(n)` SHALL return an error result. *For any*
integer `n` in `[1, 120]`, `validateDuration(n)` SHALL return a valid result. The stored
`pomodoroDuration` SHALL remain unchanged when validation fails.

**Validates: Requirements 4.1, 4.5**

---

### Property 11: Duration persistence round-trip

*For any* valid duration `d` in `[1, 120]`, calling `saveDuration(d)` followed immediately by
`loadDuration()` SHALL return the integer `d`.

**Validates: Requirements 4.3, 4.4, 4.6**

---

### Property 12: Saving duration while timer is running always stops and resets the timer

*For any* running timer and *for any* valid new duration `d` in `[1, 120]`, after `saveDuration(d)` is
called, `timerState` SHALL be `STOPPED` and `timerRemaining` SHALL equal `d * 60`.

**Validates: Requirements 4.7**

---

### Property 13: Adding a valid task creates an incomplete task in the list

*For any* task list and *for any* non-empty description string of 1–500 characters (after trimming),
calling `addTask(description)` SHALL add exactly one new entry to `AppState.tasks` with the trimmed
description and `completed = false`, increasing the list length by exactly 1.

**Validates: Requirements 5.2**

---

### Property 14: Completion toggle is an involution

*For any* task, calling `toggleComplete(id)` twice in succession SHALL leave the task's `completed`
field equal to its original value (toggle is its own inverse).

**Validates: Requirements 5.3**

---

### Property 15: Deleting a task removes it permanently

*For any* task list and *for any* task id `i` present in the list, after `deleteTask(i)`, no task
with id `i` SHALL exist in `AppState.tasks`.

**Validates: Requirements 5.4**

---

### Property 16: Editing a task updates only its description

*For any* task with id `i` and *for any* valid new description string (1–500 chars after trimming),
after `saveEdit(i, newDesc)`, the task's `description` SHALL equal `newDesc.trim()` and all other
task fields (`id`, `completed`, `createdAt`) SHALL remain unchanged.

**Validates: Requirements 5.6**

---

### Property 17: Cancelling an edit leaves the task unchanged

*For any* task and *for any* edit session started on that task, calling `cancelEdit(id)` SHALL leave
the task's `description` identical to its value before `startEdit(id)` was called.

**Validates: Requirements 5.7**

---

### Property 18: Task list persistence round-trip

*For any* array of Task objects, calling `saveTaskList(tasks)` followed immediately by `loadTaskList()`
SHALL return an array that is deeply equal to the original (same ids, descriptions, completion states,
and createdAt values).

**Validates: Requirements 5.9, 5.10**

---

### Property 19: Duplicate detection is symmetric for add and edit

*For any* description string `d`, task list `T`, and optional exclusion id `x`, `isDuplicate(d, T, x)`
SHALL return `true` if and only if there exists a task `t` in `T` such that `t.id ≠ x`,
`t.completed === false`, and `t.description.trim().toLowerCase() === d.trim().toLowerCase()`.
This holds for both the add case (`x = null`) and the edit case (`x = editingTaskId`).

**Validates: Requirements 6.1, 6.2, 6.3, 6.4**

---

### Property 20: Sort produces correctly ordered output for all options

*For any* non-empty array of tasks and *for any* sort option in `{newest, oldest, alpha}`,
`sortTasks(tasks, option)` SHALL return an array containing exactly the same tasks (same ids, same
count) reordered such that:
- `newest`: tasks are in descending `createdAt` order
- `oldest`: tasks are in ascending `createdAt` order
- `alpha`: tasks are in case-insensitive ascending lexicographic order of `description`

The original `AppState.tasks` array SHALL remain in its insertion order (sort does not mutate in place).

**Validates: Requirements 7.1, 7.2**

---

### Property 21: Sort preference persistence round-trip

*For any* sort option string `o` in `{'newest', 'oldest', 'alpha'}`, calling `saveSortPreference(o)`
followed immediately by `loadSortPreference()` SHALL return `o`.

**Validates: Requirements 7.3, 7.4**

---

### Property 22: Link validation rejects all invalid inputs

*For any* label string `l` where `l.trim().length < 1` or `l.trim().length > 30`, and *for any* URL
string `u` that does not start with `'http://'` or `'https://'`, `validateLink(l, u)` SHALL return an
error result indicating which field is invalid.

**Validates: Requirements 8.1, 8.5**

---

### Property 23: Adding a valid link creates an entry in the link list

*For any* link list and *for any* valid label (1–30 chars) and valid URL (http/https prefix), calling
`addLink(label, url)` SHALL add exactly one new entry to `AppState.links` with the given label and url,
increasing the list length by exactly 1.

**Validates: Requirements 8.2**

---

### Property 24: Deleting a link removes it permanently

*For any* link list and *for any* link id `i` present in the list, after `deleteLink(i)`, no link with
id `i` SHALL exist in `AppState.links`.

**Validates: Requirements 8.4**

---

### Property 25: Link list persistence round-trip

*For any* array of Link objects, calling `saveLinkList(links)` followed immediately by `loadLinkList()`
SHALL return an array that is deeply equal to the original (same ids, labels, and urls).

**Validates: Requirements 8.6, 8.7**

---

### Property 26: Theme toggle is an involution

*For any* theme value `t` in `{'light', 'dark'}`, calling `toggleTheme()` twice in succession SHALL
leave the active theme equal to `t` (toggle is its own inverse).

**Validates: Requirements 9.1, 9.2**

---

### Property 27: Theme persistence round-trip

*For any* theme value `t` in `{'light', 'dark'}`, calling `saveTheme(t)` followed immediately by
`loadTheme()` SHALL return `t`. When localStorage is empty, `loadTheme()` SHALL return `'light'`.

**Validates: Requirements 9.3, 9.4, 9.5**

---

## Error Handling

### localStorage Failures

All `localStorage` reads and writes are wrapped in `try/catch`. Failures (QuotaExceededError, SecurityError,
or storage being unavailable in `file://` origins in some browsers) are swallowed silently. The application
continues operating with in-memory state for the current session.

```js
// Pattern used throughout
function saveKey(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function loadKey(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch (_) { return fallback; }
}
```

### Input Validation Failures

| Widget | Trigger | User feedback | State change |
|--------|---------|---------------|--------------|
| Greeting | Name > 50 chars | Prevented by `maxlength` attribute | None |
| Timer | Duration not in [1,120] | Show `#duration-error` text | None |
| Todo | Empty/whitespace description | Show `#todo-error` text | None |
| Todo | Description > 500 chars | Prevented by `maxlength` attribute | None |
| Todo | Duplicate task | Show `#todo-error` with conflict name | Input retained |
| Links | Empty label / label > 30 chars | Show `#link-error` text | Both inputs retained |
| Links | URL without http/https | Show `#link-error` text | Both inputs retained |

All validation error messages are cleared as soon as the user starts typing in the relevant input field
(via `input` event listener).

### Timer Interval Integrity

If `tickTimer()` is called when `timerState !== 'RUNNING'` (e.g., a stale interval fires after stop),
it exits early with no side effects:

```js
function tickTimer() {
  if (AppState.timerState !== 'RUNNING') return;
  // ... normal decrement logic
}
```

### Notification Permission

`Notification.requestPermission()` is called on first `startTimer()` invocation (not on page load, to
avoid the permission prompt appearing before the user has interacted). If permission is denied or the API
is absent, `notifyUser()` silently falls through to the audio alert. If the Web Audio API is also
unavailable, the catch block in `playAlertSound()` suppresses the error — the timer still reaches 00:00
correctly.

### Corrupted localStorage Data

If `JSON.parse` throws on a stored value (e.g., data was corrupted by another extension), `loadJSON`
returns the `fallback` value. This means tasks and links reset to `[]` and the user loses their stored
data — there is no recovery mechanism (out of scope for a zero-dependency client-side app), but the app
remains functional.

---

## Testing Strategy

### Overview

Testing a zero-dependency plain-JS application requires a lightweight setup. The recommended approach is:

- **Test runner**: [Vitest](https://vitest.dev) (zero-config, ESM-native, browser-like globals)
- **PBT library**: [fast-check](https://fast-check.dev) for property-based tests
- **DOM environment**: `jsdom` (built into Vitest's `environment: 'jsdom'` config)

Since all logic in `app.js` is written as named functions exported for testing (or accessed via a
`window.__test__` escape hatch for the non-module build), tests import and call functions directly
without spinning up a browser.

### Test File Structure

```
tests/
  greeting.test.js    ← formatTime, formatDate, getGreeting, buildGreetingText
  timer.test.js       ← formatTimerDisplay, tickTimer, resetTimer, validateDuration,
                         saveDuration / loadDuration, button state machine
  todo.test.js        ← addTask, deleteTask, toggleComplete, saveEdit, cancelEdit,
                         validateTaskDescription, isDuplicate, sortTasks,
                         saveTaskList / loadTaskList
  links.test.js       ← addLink, deleteLink, validateLink, saveLinkList / loadLinkList
  theme.test.js       ← toggleTheme, saveTheme / loadTheme
  storage.test.js     ← saveKey / loadKey / loadJSON error resilience
```

### Property-Based Tests

Each correctness property maps to exactly one `fc.assert(fc.property(...))` call.
Minimum run count: **100 iterations per property** (fast-check default is 100; raise to 200 for
sorting properties where input size matters).

Tag comment format on each property test:
```js
// Feature: todo-life-dashboard, Property 3: Greeting selection partitions all hours correctly
```

#### Example property test (Property 3)

```js
import fc from 'fast-check';
import { getGreeting } from '../js/app.js';

test('Property 3: greeting selection partitions all hours correctly', () => {
  // Feature: todo-life-dashboard, Property 3: Greeting selection partitions all hours correctly
  fc.assert(fc.property(
    fc.integer({ min: 0, max: 23 }),
    (hour) => {
      const greeting = getGreeting(hour);
      if (hour >= 5  && hour <= 11) return greeting === 'Good Morning';
      if (hour >= 12 && hour <= 17) return greeting === 'Good Afternoon';
      if (hour >= 18 && hour <= 21) return greeting === 'Good Evening';
      return greeting === 'Good Night';
    }
  ), { numRuns: 100 });
});
```

#### Example property test (Property 19 — duplicate detection)

```js
import fc from 'fast-check';
import { isDuplicate } from '../js/app.js';

const taskArb = fc.record({
  id:          fc.uuidV4(),
  description: fc.string({ minLength: 1, maxLength: 500 }),
  completed:   fc.boolean(),
  createdAt:   fc.integer({ min: 0 }),
});

test('Property 19: duplicate detection is correct for add and edit', () => {
  // Feature: todo-life-dashboard, Property 19: Duplicate detection is symmetric for add and edit
  fc.assert(fc.property(
    fc.string({ minLength: 1, maxLength: 500 }),
    fc.array(taskArb, { minLength: 0, maxLength: 20 }),
    fc.option(fc.uuidV4(), { nil: null }),
    (desc, tasks, excludeId) => {
      const result = isDuplicate(desc, tasks, excludeId);
      const expected = tasks.some(t =>
        t.id !== excludeId &&
        !t.completed &&
        t.description.trim().toLowerCase() === desc.trim().toLowerCase()
      );
      return result === expected;
    }
  ), { numRuns: 200 });
});
```

### Unit / Example Tests

Beyond the property tests, unit tests cover:
- Specific format examples: `formatDate` on a known date, `formatTimerDisplay(0)` → `"00:00"`,
  `formatTimerDisplay(3599)` → `"59:59"`
- localStorage error resilience: mock `localStorage.setItem` to throw, verify `saveKey` swallows it
- Notification fallback: mock `Notification` as absent, verify `playAlertSound` is called
- Edit cancel: start edit, cancel, verify description unchanged
- Sort stability: tasks with identical descriptions maintain relative order under `alpha` sort
- Empty link list on localStorage failure (mock `getItem` to throw)

### Integration / Smoke Tests

Since the application is pure client-side, integration tests open `index.html` in a headless browser
(Playwright or Puppeteer) and exercise end-to-end flows:
- Complete Pomodoro cycle (shorten duration to 1 minute for speed)
- Add → complete → delete task round-trip
- Add link → click opens new tab
- Theme toggle persists across page reload

These are kept to a small number (3–5 flows) and are run separately from the unit/property suite.

### Running Tests

```bash
# Install dev dependencies (one-time)
npm install --save-dev vitest jsdom fast-check

# Run all unit + property tests (single pass, no watch)
npx vitest --run

# Run with coverage
npx vitest --run --coverage
```

No build step is required. Tests import directly from `js/app.js` using ES module exports.

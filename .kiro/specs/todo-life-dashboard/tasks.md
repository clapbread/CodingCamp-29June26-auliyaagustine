# Implementation Plan: Todo Life Dashboard

## Overview

Implement a zero-dependency, single-page productivity dashboard using plain HTML, CSS, and Vanilla JavaScript.
All logic lives in `js/app.js`, all styles in `css/style.css`, with a static `index.html` shell.
Widgets are built incrementally — state management and storage first, then each widget, then integration.

---

## Tasks

- [x] 1. Scaffold project structure and HTML shell
  - Create `index.html` with semantic HTML sections for all four widgets (Greeting, Focus Timer, To-Do List, Quick Links) plus the theme toggle button
  - Include all static element IDs referenced in the design (`#greeting-text`, `#clock`, `#date`, `#name-input`, `#name-save`, `#timer-display`, `#timer-start`, `#timer-stop`, `#timer-reset`, `#duration-input`, `#duration-save`, `#duration-error`, `#todo-input`, `#todo-add`, `#todo-error`, `#todo-sort`, `#task-list`, `#link-label-input`, `#link-url-input`, `#link-add`, `#link-error`, `#link-list`, `#theme-toggle`)
  - Create empty `css/style.css` and `js/app.js` files
  - Add `<link>` and deferred `<script>` tags to `index.html`
  - _Requirements: NFR-1, NFR-4_

- [x] 2. Implement CSS theme system and responsive layout
  - [x] 2.1 Define CSS custom properties for light theme and `[data-theme="dark"]` overrides
    - Implement all design tokens: `--bg-primary`, `--bg-secondary`, `--text-primary`, `--text-secondary`, `--accent`, `--border`, `--shadow`, `--danger`, `--success`
    - _Requirements: 9.1, 9.2, NFR-3_
  - [x] 2.2 Implement responsive grid layout
    - Single-column below 768 px; two-column grid (Timer + Links top row, Todo full-width bottom row) at ≥ 768 px; max-width constraint at ≥ 1200 px
    - Apply base widget card styles (padding, border-radius, shadow) using CSS custom properties only
    - _Requirements: NFR-3_

- [x] 3. Implement state management and localStorage helpers
  - [x] 3.1 Define `AppState` object with all default values and implement `generateId()`
    - Define `AppState` with fields: `userName`, `pomodoroDuration`, `timerRemaining`, `timerState`, `timerIntervalId`, `tasks`, `sortOption`, `editingTaskId`, `links`, `theme`
    - Implement `generateId()` using `crypto.randomUUID()` with `Date.now().toString(36)` fallback
    - _Requirements: NFR-1_
  - [x] 3.2 Implement `saveKey()`, `loadKey()`, `loadJSON()`, and `loadState()`
    - Wrap all `localStorage` calls in `try/catch`; swallow errors silently
    - `loadState()` reads all six persisted keys and populates `AppState`; falls back to defaults where no value is stored
    - _Requirements: 2.6, 4.6, 5.9, 5.10, 7.3, 8.7, 8.8, 9.5, 9.6_
  - [x] 3.3 Write unit tests for storage helpers
    - Test `saveKey` / `loadKey` / `loadJSON` error resilience by mocking `localStorage.setItem` and `getItem` to throw
    - Test `loadState()` fallback values when localStorage is empty
    - _Requirements: 2.6, 4.6, 8.8, 9.6_

- [ ] 4. Implement Greeting widget
  - [x] 4.1 Implement pure greeting functions: `formatTime`, `formatDate`, `getGreeting`, `buildGreetingText`
    - `formatTime(date)` → `"HH:MM"` (zero-padded)
    - `formatDate(date)` → `"Weekday, DD Month YYYY"` via `toLocaleDateString('en-GB', ...)`
    - `getGreeting(hour)` → one of four strings based on hour ranges [0–4, 22–23], [5–11], [12–17], [18–21]
    - `buildGreetingText(greeting, name)` → appends `", " + name` when name is non-empty after trim
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.2, 2.5_
  - [-] 4.2 Write property test for `formatTime` (Property 1)
    - **Property 1: Time display always matches HH:MM format**
    - **Validates: Requirements 1.2**
  - [-] 4.3 Write property test for `formatDate` (Property 2)
    - **Property 2: Date display always matches the normative format**
    - **Validates: Requirements 1.3**
  - [-] 4.4 Write property test for `getGreeting` (Property 3)
    - **Property 3: Greeting selection partitions all hours correctly**
    - **Validates: Requirements 1.4, 1.5, 1.6, 1.7**
  - [-] 4.5 Write property test for `buildGreetingText` (Property 4)
    - **Property 4: Greeting with name appends correctly**
    - **Validates: Requirements 2.2, 2.5**
  - [x] 4.6 Implement `renderGreeting()`, `saveName()`, `loadName()`, and `initGreeting()`
    - `renderGreeting()` updates `#greeting-text`, `#clock`, and `#date` from `AppState`
    - `saveName(n)` trims input, updates `AppState.userName`, calls `saveKey('tld_userName', ...)`, calls `renderGreeting()`
    - `initGreeting()` starts a `setInterval` firing every 1000 ms, calls `renderGreeting()` immediately
    - Bind `#name-save` click event; clear error state on `#name-input` `input` event
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [~] 4.7 Write property test for name persistence round-trip (Property 5)
    - **Property 5: Name persistence round-trip**
    - **Validates: Requirements 2.3, 2.4**

- [ ] 5. Implement Focus Timer widget
  - [x] 5.1 Implement pure timer functions: `formatTimerDisplay`, `validateDuration`
    - `formatTimerDisplay(s)` → `"MM:SS"` for any integer `s` in [0, 7200]
    - `validateDuration(n)` → returns `{ valid: boolean, message: string }`; valid when `n` is an integer in [1, 120]
    - _Requirements: 3.6, 4.1, 4.5_
  - [-] 5.2 Write property test for `formatTimerDisplay` (Property 6)
    - **Property 6: Timer display always matches MM:SS format**
    - **Validates: Requirements 3.6**
  - [~] 5.3 Write property test for `validateDuration` (Property 10)
    - **Property 10: Duration validation rejects out-of-range values**
    - **Validates: Requirements 4.1, 4.5**
  - [x] 5.4 Implement timer state machine: `startTimer`, `stopTimer`, `resetTimer`, `tickTimer`
    - `startTimer()`: guards against invalid state, calls `Notification.requestPermission()` on first call, starts `setInterval` → assigns to `AppState.timerIntervalId`, sets `timerState = 'RUNNING'`
    - `stopTimer()`: clears interval, sets `timerState = 'PAUSED'`
    - `resetTimer()`: clears interval, sets `timerRemaining = pomodoroDuration * 60`, sets `timerState = 'STOPPED'`
    - `tickTimer()`: early-exit guard when `timerState !== 'RUNNING'`; decrements `timerRemaining`; when it reaches 0 transitions to `'COMPLETED'`, clears interval, calls `notifyUser()`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8, 3.9_
  - [~] 5.5 Write property test for timer countdown (Property 7)
    - **Property 7: Timer countdown decrements correctly and never underflows**
    - **Validates: Requirements 3.2, 3.5**
  - [~] 5.6 Write property test for `resetTimer` (Property 8)
    - **Property 8: Timer reset always returns to stopped state with correct duration**
    - **Validates: Requirements 3.4**
  - [~] 5.7 Write property test for timer button states (Property 9)
    - **Property 9: Timer button configuration is consistent with timer state**
    - **Validates: Requirements 3.7, 3.8, 3.9**
  - [~] 5.8 Implement `notifyUser()` and `playAlertSound()`
    - `notifyUser()`: shows browser Notification if `Notification.permission === 'granted'`; otherwise calls `playAlertSound()`
    - `playAlertSound()`: creates Web Audio `OscillatorNode` at 880 Hz for 0.6 s inside `try/catch`
    - _Requirements: 3.5_
  - [~] 5.9 Implement `saveDuration()`, `loadDuration()`, `renderTimer()`, and `initTimer()`
    - `saveDuration(val)`: validates, stops timer if running, updates `AppState`, saves to localStorage, calls `renderTimer()`
    - `loadDuration()`: reads `tld_pomodoroDuration` with fallback 25
    - `renderTimer()`: updates `#timer-display`, sets `disabled` on Start/Stop/Reset buttons per state machine table, updates `#duration-input` value
    - `initTimer()`: binds Start/Stop/Reset and `#duration-save` click events; calls `renderTimer()`
    - _Requirements: 3.1, 3.6, 3.7, 3.8, 3.9, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
  - [~] 5.10 Write property test for duration persistence round-trip (Property 11)
    - **Property 11: Duration persistence round-trip**
    - **Validates: Requirements 4.3, 4.4, 4.6**
  - [~] 5.11 Write property test for saving duration while timer is running (Property 12)
    - **Property 12: Saving duration while timer is running always stops and resets the timer**
    - **Validates: Requirements 4.7**

- [~] 6. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Implement To-Do List widget
  - [x] 7.1 Implement `validateTaskDescription` and `isDuplicate`
    - `validateTaskDescription(s)` → `{ valid: boolean, message: string }`; valid when trimmed length is 1–500
    - `isDuplicate(description, tasks, excludeId)` → case-insensitive, trimmed match against incomplete tasks only; `excludeId` is `null` for add, task id for edit
    - _Requirements: 5.2, 5.8, 6.1, 6.2, 6.3, 6.4_
  - [~] 7.2 Write property test for `isDuplicate` (Property 19)
    - **Property 19: Duplicate detection is symmetric for add and edit**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4**
  - [x] 7.3 Implement `addTask`, `deleteTask`, `toggleComplete`
    - `addTask(description)`: validates → duplicate check → unshift new Task object with `generateId()` and `Date.now()` createdAt → `saveKey('tld_tasks', ...)` → `renderTodoList()` → clear and focus `#todo-input`
    - `deleteTask(id)`: filter out task → save → render
    - `toggleComplete(id)`: flip `completed` field → save → render
    - _Requirements: 5.2, 5.3, 5.4, 5.8, 5.9, 6.1, 6.2_
  - [~] 7.4 Write property test for adding a valid task (Property 13)
    - **Property 13: Adding a valid task creates an incomplete task in the list**
    - **Validates: Requirements 5.2**
  - [~] 7.5 Write property test for completion toggle involution (Property 14)
    - **Property 14: Completion toggle is an involution**
    - **Validates: Requirements 5.3**
  - [~] 7.6 Write property test for `deleteTask` (Property 15)
    - **Property 15: Deleting a task removes it permanently**
    - **Validates: Requirements 5.4**
  - [~] 7.7 Implement `startEdit`, `saveEdit`, `cancelEdit`
    - `startEdit(id)`: sets `AppState.editingTaskId = id` → `renderTodoList()`
    - `saveEdit(id, newDesc)`: validate → duplicate check excluding current id → update description → clear `editingTaskId` → save → render
    - `cancelEdit(id)`: clears `editingTaskId` → render
    - _Requirements: 5.5, 5.6, 5.7, 6.3, 6.4_
  - [~] 7.8 Write property test for `saveEdit` (Property 16)
    - **Property 16: Editing a task updates only its description**
    - **Validates: Requirements 5.6**
  - [~] 7.9 Write property test for `cancelEdit` (Property 17)
    - **Property 17: Cancelling an edit leaves the task unchanged**
    - **Validates: Requirements 5.7**
  - [~] 7.10 Implement `sortTasks` and `saveSortPreference`, `loadSortPreference`
    - `sortTasks(tasks, option)`: returns a sorted copy (never mutates `AppState.tasks`); supports `'newest'`, `'oldest'`, `'alpha'`
    - Bind `#todo-sort` change event to update `AppState.sortOption`, persist, and call `renderTodoList()`
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [~] 7.11 Write property test for `sortTasks` (Property 20)
    - **Property 20: Sort produces correctly ordered output for all options**
    - **Validates: Requirements 7.1, 7.2**
  - [~] 7.12 Write property test for sort preference persistence round-trip (Property 21)
    - **Property 21: Sort preference persistence round-trip**
    - **Validates: Requirements 7.3, 7.4**
  - [~] 7.13 Implement `renderTaskItem`, `renderTodoList`, and `saveTaskList`, `loadTaskList`, `initTodo`
    - `renderTaskItem(task)`: builds a `<li>` with display or edit-mode markup depending on `AppState.editingTaskId`
    - `renderTodoList()`: calls `sortTasks(AppState.tasks, AppState.sortOption)`, clears `#task-list`, appends rendered items
    - `saveTaskList` / `loadTaskList`: wrappers over `saveKey` / `loadJSON`
    - `initTodo()`: binds `#todo-add` click and Enter key on `#todo-input`; clears errors on `input` event; calls `renderTodoList()`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10, 7.1, 7.2_
  - [~] 7.14 Write property test for task list persistence round-trip (Property 18)
    - **Property 18: Task list persistence round-trip**
    - **Validates: Requirements 5.9, 5.10**

- [ ] 8. Implement Quick Links widget
  - [x] 8.1 Implement `validateLink`
    - `validateLink(label, url)` → `{ valid: boolean, message: string }`; label must be 1–30 chars trimmed; URL must start with `'http://'` or `'https://'`
    - _Requirements: 8.1, 8.5_
  - [~] 8.2 Write property test for `validateLink` (Property 22)
    - **Property 22: Link validation rejects all invalid inputs**
    - **Validates: Requirements 8.1, 8.5**
  - [x] 8.3 Implement `addLink`, `deleteLink`, `openLink`, `saveLinkList`, `loadLinkList`
    - `addLink(label, url)`: validate → push new Link with `generateId()` → `saveKey('tld_links', ...)` → `renderLinkList()`
    - `deleteLink(id)`: filter → save → render
    - `openLink(url)`: `window.open(url, '_blank')`
    - _Requirements: 8.2, 8.3, 8.4, 8.6, 8.7, 8.8_
  - [~] 8.4 Write property test for `addLink` (Property 23)
    - **Property 23: Adding a valid link creates an entry in the link list**
    - **Validates: Requirements 8.2**
  - [~] 8.5 Write property test for `deleteLink` (Property 24)
    - **Property 24: Deleting a link removes it permanently**
    - **Validates: Requirements 8.4**
  - [~] 8.6 Write property test for link list persistence round-trip (Property 25)
    - **Property 25: Link list persistence round-trip**
    - **Validates: Requirements 8.6, 8.7**
  - [~] 8.7 Implement `renderLinkList` and `initLinks`
    - `renderLinkList()`: clears `#link-list`, appends a `<button>` per link (with label and delete control)
    - `initLinks()`: binds `#link-add` click; clears errors on `input` events; calls `renderLinkList()`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.7_

- [x] 9. Implement Theme Toggle
  - [x] 9.1 Implement `applyTheme`, `toggleTheme`, `saveTheme`, `loadTheme`, and `initTheme`
    - `applyTheme(t)`: sets `data-theme` attribute on `<html>`, updates `aria-pressed` on `#theme-toggle`
    - `toggleTheme()`: flips `AppState.theme` between `'light'` and `'dark'`, calls `applyTheme`, calls `saveTheme`
    - `saveTheme(t)` / `loadTheme()`: wrappers over `saveKey` / `loadKey` with `'light'` fallback
    - `initTheme()`: binds `#theme-toggle` click; calls `applyTheme(AppState.theme)`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [~] 9.2 Write property test for theme toggle involution (Property 26)
    - **Property 26: Theme toggle is an involution**
    - **Validates: Requirements 9.1, 9.2**
  - [~] 9.3 Write property test for theme persistence round-trip (Property 27)
    - **Property 27: Theme persistence round-trip**
    - **Validates: Requirements 9.3, 9.4, 9.5**

- [ ] 10. Wire everything together in `DOMContentLoaded` bootstrap
  - [~] 10.1 Implement the `DOMContentLoaded` bootstrap in `js/app.js`
    - Call `loadState()` first, then `initTheme()`, `initGreeting()`, `initTimer()`, `initTodo()`, `initLinks()` in order
    - Wrap the entire `app.js` in an IIFE to keep `AppState` out of global scope; expose named functions via `window.__test__` for test access
    - Verify that the dashboard loads with persisted state on page refresh
    - _Requirements: 1.1, 3.1, 4.4, 5.10, 7.3, 8.7, 9.4, NFR-1_
  - [~] 10.2 Set up Vitest test infrastructure
    - Create `package.json` with `vitest`, `jsdom`, and `fast-check` as dev dependencies (pinned versions)
    - Create `vitest.config.js` with `environment: 'jsdom'`
    - Create test files: `tests/greeting.test.js`, `tests/timer.test.js`, `tests/todo.test.js`, `tests/links.test.js`, `tests/theme.test.js`, `tests/storage.test.js`
    - _Requirements: NFR-1_

- [~] 11. Final checkpoint — Ensure all tests pass
  - Run `npx vitest --run` and confirm all property-based and unit tests pass.
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use `fast-check`; each maps 1-to-1 to a numbered Correctness Property in the design document
- Unit tests cover specific format examples and error-resilience scenarios
- All DOM mutations happen exclusively inside `render*()` functions — never inline in event handlers
- `AppState` is never a global; it is scoped inside an IIFE to prevent accidental mutation from the console

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["3.1"] },
    { "id": 1, "tasks": ["3.2", "2.1", "2.2"] },
    { "id": 2, "tasks": ["3.3", "4.1", "5.1", "7.1", "8.1", "9.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "4.4", "4.5", "5.2", "5.3", "7.2", "8.2", "9.2", "9.3"] },
    { "id": 4, "tasks": ["4.6", "5.4", "7.3", "8.3"] },
    { "id": 5, "tasks": ["4.7", "5.5", "5.6", "5.7", "7.4", "7.5", "7.6", "8.4", "8.5"] },
    { "id": 6, "tasks": ["5.8", "7.7", "8.6", "8.7"] },
    { "id": 7, "tasks": ["5.9", "7.8", "7.9", "7.10"] },
    { "id": 8, "tasks": ["5.10", "5.11", "7.11", "7.12", "7.13"] },
    { "id": 9, "tasks": ["7.14", "10.1"] },
    { "id": 10, "tasks": ["10.2"] }
  ]
}
```

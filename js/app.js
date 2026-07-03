(function () {
  'use strict';

  // === STATE ===

  const AppState = {
    // Greeting
    userName: '',               // string, trimmed, max 50 chars; '' means no name

    // Timer
    pomodoroDuration: 25,       // integer, 1–120 (minutes)
    timerRemaining: 1500,       // integer (seconds); derived from pomodoroDuration on init/reset
    timerState: 'STOPPED',      // 'STOPPED' | 'RUNNING' | 'PAUSED' | 'COMPLETED'
    timerIntervalId: null,      // return value of setInterval; null when not running

    // Tasks
    tasks: [],                  // Task[]
    sortOption: 'newest',       // 'newest' | 'oldest' | 'alpha'
    editingTaskId: null,        // string | null; id of task currently in edit mode

    // Links
    links: [],                  // Link[]

    // Theme
    theme: 'light',             // 'light' | 'dark'
  };

  // === HELPERS ===

  /**
   * Generates a unique ID using crypto.randomUUID() when available,
   * with a Date.now() + Math.random() fallback for older environments.
   * @returns {string}
   */
  function generateId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    // Fallback for older Safari / file:// quirks
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  // === STORAGE ===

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

  function loadState() {
    AppState.userName         = loadKey('tld_userName', '');
    AppState.pomodoroDuration = parseInt(loadKey('tld_pomodoroDuration', '25'), 10) || 25;
    AppState.timerRemaining   = AppState.pomodoroDuration * 60;
    AppState.tasks            = loadJSON('tld_tasks', []);
    AppState.sortOption       = loadKey('tld_sortOption', 'newest');
    AppState.links            = loadJSON('tld_links', []);
    AppState.theme            = loadKey('tld_theme', 'light');
  }

  // === GREETING ===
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

  function getGreeting(hour) {
    if (hour >= 5  && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 17) return 'Good Afternoon';
    if (hour >= 18 && hour <= 21) return 'Good Evening';
    return 'Good Night';  // 22–23 and 0–4
  }

  function buildGreetingText(greeting, name) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    return trimmed ? `${greeting}, ${trimmed}` : greeting;
  }

  function renderGreeting() {
    const now = new Date();
    const greetingEl = document.getElementById('greeting-text');
    const clockEl    = document.getElementById('clock');
    const dateEl     = document.getElementById('date');
    if (greetingEl) greetingEl.textContent = buildGreetingText(getGreeting(now.getHours()), AppState.userName);
    if (clockEl)    clockEl.textContent    = formatTime(now);
    if (dateEl)     dateEl.textContent     = formatDate(now);
  }

  function saveName(n) {
    const trimmed = typeof n === 'string' ? n.trim() : '';
    AppState.userName = trimmed;
    saveKey('tld_userName', trimmed);
    renderGreeting();
  }

  function loadName() {
    return loadKey('tld_userName', '');
  }

  function initGreeting() {
    const saveBtn   = document.getElementById('name-save');
    const nameInput = document.getElementById('name-input');

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        saveName(nameInput ? nameInput.value : '');
      });
    }
    if (nameInput) {
      nameInput.addEventListener('input', () => {
        // Clear any error state
        nameInput.removeAttribute('aria-invalid');
      });
      // Pre-fill with saved name
      nameInput.value = AppState.userName;
    }

    renderGreeting();
    setInterval(renderGreeting, 1000);
  }

  // === THEME ===
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(t === 'dark'));
  }

  function toggleTheme() {
    AppState.theme = AppState.theme === 'light' ? 'dark' : 'light';
    applyTheme(AppState.theme);
    saveTheme(AppState.theme);
  }

  function saveTheme(t) {
    saveKey('tld_theme', t);
  }

  function loadTheme() {
    return loadKey('tld_theme', 'light');
  }

  function initTheme() {
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', toggleTheme);
    applyTheme(AppState.theme);
  }

  // === LINKS ===
  function validateLink(label, url) {
    const trimmedLabel = typeof label === 'string' ? label.trim() : '';
    if (trimmedLabel.length < 1) {
      return { valid: false, message: 'Link label cannot be empty.' };
    }
    if (trimmedLabel.length > 30) {
      return { valid: false, message: 'Link label must be 30 characters or fewer.' };
    }
    const trimmedUrl = typeof url === 'string' ? url.trim() : '';
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      return { valid: false, message: 'URL must start with http:// or https://.' };
    }
    return { valid: true, message: '' };
  }

  function addLink(label, url) {
    const validation = validateLink(label, url);
    if (!validation.valid) {
      const errEl = document.getElementById('link-error');
      if (errEl) errEl.textContent = validation.message;
      return;
    }
    const link = {
      id: generateId(),
      label: label.trim(),
      url: url.trim(),
    };
    AppState.links.push(link);
    saveKey('tld_links', AppState.links);
    if (typeof renderLinkList === 'function') renderLinkList();
    const errEl = document.getElementById('link-error');
    if (errEl) errEl.textContent = '';
  }

  function deleteLink(id) {
    AppState.links = AppState.links.filter(l => l.id !== id);
    saveKey('tld_links', AppState.links);
    if (typeof renderLinkList === 'function') renderLinkList();
  }

  function openLink(url) {
    window.open(url, '_blank');
  }

  function saveLinkList(links) {
    saveKey('tld_links', links);
  }

  function loadLinkList() {
    return loadJSON('tld_links', []);
  }

  // === TIMER ===

  function formatTimerDisplay(seconds) {
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
    const ss = String(seconds % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function validateDuration(n) {
    if (!Number.isInteger(n) || n < 1 || n > 120) {
      return { valid: false, message: 'Duration must be a whole number between 1 and 120 minutes.' };
    }
    return { valid: true, message: '' };
  }

  function startTimer() {
    if (AppState.timerState === 'RUNNING' || AppState.timerState === 'COMPLETED') return;
    if (!AppState._notificationRequested) {
      AppState._notificationRequested = true;
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }
    AppState.timerIntervalId = setInterval(tickTimer, 1000);
    AppState.timerState = 'RUNNING';
    if (typeof renderTimer === 'function') renderTimer();
  }

  function stopTimer() {
    if (AppState.timerState !== 'RUNNING') return;
    clearInterval(AppState.timerIntervalId);
    AppState.timerIntervalId = null;
    AppState.timerState = 'PAUSED';
    if (typeof renderTimer === 'function') renderTimer();
  }

  function resetTimer() {
    clearInterval(AppState.timerIntervalId);
    AppState.timerIntervalId = null;
    AppState.timerRemaining = AppState.pomodoroDuration * 60;
    AppState.timerState = 'STOPPED';
    if (typeof renderTimer === 'function') renderTimer();
  }

  function tickTimer() {
    if (AppState.timerState !== 'RUNNING') return;
    AppState.timerRemaining -= 1;
    if (AppState.timerRemaining <= 0) {
      AppState.timerRemaining = 0;
      AppState.timerState = 'COMPLETED';
      clearInterval(AppState.timerIntervalId);
      AppState.timerIntervalId = null;
      if (typeof renderTimer === 'function') renderTimer();
      if (typeof notifyUser === 'function') notifyUser();
    } else {
      if (typeof renderTimer === 'function') renderTimer();
    }
  }

  // === TODO ===

  function validateTaskDescription(s) {
    const trimmed = typeof s === 'string' ? s.trim() : '';
    if (trimmed.length < 1) {
      return { valid: false, message: 'Task description cannot be empty.' };
    }
    if (trimmed.length > 500) {
      return { valid: false, message: 'Task description must be 500 characters or fewer.' };
    }
    return { valid: true, message: '' };
  }

  function isDuplicate(description, tasks, excludeId = null) {
    const normalised = description.trim().toLowerCase();
    return tasks.some(task =>
      task.id !== excludeId &&
      !task.completed &&
      task.description.trim().toLowerCase() === normalised
    );
  }

  function addTask(description) {
    const validation = validateTaskDescription(description);
    if (!validation.valid) {
      const errEl = document.getElementById('todo-error');
      if (errEl) errEl.textContent = validation.message;
      return;
    }
    if (isDuplicate(description.trim(), AppState.tasks, null)) {
      const errEl = document.getElementById('todo-error');
      if (errEl) errEl.textContent = 'A task with this description already exists.';
      return;
    }
    const newTask = {
      id: generateId(),
      description: description.trim(),
      completed: false,
      createdAt: Date.now(),
    };
    AppState.tasks.unshift(newTask);
    saveKey('tld_tasks', AppState.tasks);
    if (typeof renderTodoList === 'function') renderTodoList();
    const inputEl = document.getElementById('todo-input');
    if (inputEl) {
      inputEl.value = '';
      inputEl.focus();
    }
  }

  function deleteTask(id) {
    AppState.tasks = AppState.tasks.filter(t => t.id !== id);
    saveKey('tld_tasks', AppState.tasks);
    if (typeof renderTodoList === 'function') renderTodoList();
  }

  function toggleComplete(id) {
    const task = AppState.tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
    }
    saveKey('tld_tasks', AppState.tasks);
    if (typeof renderTodoList === 'function') renderTodoList();
  }

  // === TEST EXPORTS ===
  window.__test__ = { generateId, saveKey, loadKey, loadJSON, loadState, formatTime, formatDate, getGreeting, buildGreetingText, renderGreeting, saveName, loadName, initGreeting, applyTheme, toggleTheme, saveTheme, loadTheme, initTheme, validateLink, formatTimerDisplay, validateDuration, startTimer, stopTimer, resetTimer, tickTimer, validateTaskDescription, isDuplicate, addTask, deleteTask, toggleComplete };
})();

# Requirements Document

## Introduction

The **To Do List Life Dashboard** is a client-side web application built with plain HTML, CSS, and Vanilla JavaScript. It serves as a personal productivity hub accessible as a standalone web page or browser extension. The dashboard combines a live greeting, a Pomodoro-style focus timer, a to-do list, and a quick-links panel — all persisted entirely in the browser's Local Storage. No server, no framework, no build tools.

---

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **User**: The person using the Dashboard in a browser.
- **Greeting_Widget**: The UI section that displays the current time, date, and a personalised greeting.
- **Focus_Timer**: The UI section that implements a countdown timer inspired by the Pomodoro Technique.
- **Todo_List**: The UI section that manages a collection of tasks.
- **Quick_Links**: The UI section that manages a collection of user-defined URL shortcuts.
- **Task**: A single item in the Todo_List, consisting of a text description and a completion state.
- **Link**: A single item in the Quick_Links section, consisting of a label and a URL.
- **Local_Storage**: The browser's `localStorage` API used as the sole persistence layer.
- **Theme**: The visual colour scheme of the Dashboard, either Light or Dark.
- **Pomodoro_Duration**: The configurable countdown length for the Focus_Timer, defaulting to 25 minutes.
- **Duplicate_Task**: A Task whose trimmed, case-insensitive text is identical to an existing incomplete Task.

---

## Requirements

### Requirement 1: Live Greeting

**User Story:** As a User, I want to see the current time, date, and a time-appropriate greeting when I open the Dashboard, so that I have an immediate sense of context without opening another app.

#### Acceptance Criteria

1. WHEN the Dashboard is opened, THE Greeting_Widget SHALL display the current local time and date immediately.
2. WHEN each second elapses, THE Greeting_Widget SHALL update the displayed time to reflect the current local time in HH:MM format.
3. THE Greeting_Widget SHALL display the current local date in the normative format "DayOfWeek, DD Month YYYY" (e.g., "Monday, 30 June 2025").
4. IF the local hour is between 05 and 11 inclusive, THEN THE Greeting_Widget SHALL display the greeting "Good Morning".
5. IF the local hour is between 12 and 17 inclusive, THEN THE Greeting_Widget SHALL display the greeting "Good Afternoon".
6. IF the local hour is between 18 and 21 inclusive, THEN THE Greeting_Widget SHALL display the greeting "Good Evening".
7. IF the local hour is 22 or greater, OR the local hour is between 0 and 4 inclusive, THEN THE Greeting_Widget SHALL display the greeting "Good Night".

---

### Requirement 2: Custom Name in Greeting

**User Story:** As a User, I want to personalise the greeting with my own name, so that the Dashboard feels tailored to me.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL provide an input control that allows the User to enter a display name of up to 50 characters, and SHALL prevent input of any character beyond the 50th.
2. WHEN the User activates the Save control for the display name, THE Greeting_Widget SHALL append the name to the greeting message (e.g., "Good Morning, Alex").
3. WHEN the User activates the Save control for the display name, THE Dashboard SHALL persist the name in Local_Storage.
4. WHEN the Dashboard is loaded and a persisted name exists in Local_Storage, THE Greeting_Widget SHALL restore and display the saved name without requiring re-entry.
5. IF the User clears the display name field (i.e., the field contains only whitespace or is empty) and activates the Save control, THEN THE Greeting_Widget SHALL display the greeting without a name suffix.
6. IF the Dashboard is loaded and Local_Storage is unavailable or write to Local_Storage fails, THEN THE Dashboard SHALL continue to function in-session without persisting the name, and SHALL NOT display an error to the User.

---

### Requirement 3: Focus Timer

**User Story:** As a User, I want a configurable countdown timer, so that I can work in focused intervals and take structured breaks.

#### Acceptance Criteria

1. WHEN the Dashboard is loaded, THE Focus_Timer SHALL initialise the countdown display to the current Pomodoro_Duration and enter the stopped state.
2. WHEN the User activates the Start control while the Focus_Timer is in the stopped or paused state, THE Focus_Timer SHALL begin counting down in one-second decrements from the current remaining time and update the displayed time each second.
3. WHEN the User activates the Stop control while the Focus_Timer is running, THE Focus_Timer SHALL pause the countdown and retain the remaining time at the moment of pausing.
4. WHEN the User activates the Reset control, THE Focus_Timer SHALL stop any active countdown and reset the displayed time to the current Pomodoro_Duration, entering the stopped state.
5. WHEN the countdown reaches 00:00, THE Focus_Timer SHALL stop automatically; THE Dashboard SHALL attempt to issue a browser notification, and IF notification permission has not been granted, SHALL fall back to playing an audible alert.
6. THE Focus_Timer SHALL display the remaining time in MM:SS format, where MM is zero-padded to two digits and SS is zero-padded to two digits.
7. WHILE the Focus_Timer is running, THE Focus_Timer SHALL disable the Start control and enable the Stop control.
8. WHILE the Focus_Timer is in the stopped or paused state, THE Focus_Timer SHALL enable the Start control and disable the Stop control.
9. WHEN the countdown reaches 00:00, THE Focus_Timer SHALL disable both the Start and Stop controls and enable only the Reset control.

---

### Requirement 4: Change Pomodoro Duration

**User Story:** As a User, I want to change the focus timer duration, so that I can adapt the intervals to my personal work style.

#### Acceptance Criteria

1. THE Focus_Timer SHALL provide an input control that allows the User to set the Pomodoro_Duration to any whole number of minutes between 1 and 120 inclusive.
2. WHEN the User saves a new Pomodoro_Duration, THE Focus_Timer SHALL reset the countdown to the new duration within 100 milliseconds.
3. WHEN the User saves a new Pomodoro_Duration, THE Dashboard SHALL persist the value in Local_Storage.
4. WHEN the Dashboard is loaded, IF a persisted Pomodoro_Duration exists in Local_Storage, THEN THE Focus_Timer SHALL initialise to the persisted duration.
5. IF the User enters a value outside the range 1–120, THEN THE Focus_Timer SHALL display a validation error and retain the previous Pomodoro_Duration.
6. IF the Dashboard is loaded and no persisted Pomodoro_Duration exists in Local_Storage, THEN THE Focus_Timer SHALL default the Pomodoro_Duration to 25 minutes.
7. WHEN the User saves a new Pomodoro_Duration while the Focus_Timer is actively running, THE Focus_Timer SHALL stop the active countdown, apply the new duration, and reset to the stopped state displaying the new Pomodoro_Duration.

---

### Requirement 5: To-Do List — Core Task Management

**User Story:** As a User, I want to add, edit, complete, and delete tasks, so that I can track what I need to do throughout the day.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a text input and a submission control for adding new Tasks.
2. WHEN the User submits a new Task with a non-empty, trimmed description between 1 and 500 characters, THE Todo_List SHALL add the Task to the list with an incomplete state.
3. WHEN the User activates the complete control on a Task, THE Todo_List SHALL toggle the Task's completion state.
4. WHEN the User activates the delete control on a Task, THE Todo_List SHALL remove that Task from the list permanently.
5. WHEN the User activates the edit control on a Task, THE Todo_List SHALL replace the Task's display text with a pre-filled editable input field containing the current description.
6. WHEN the User saves an edited Task description that is non-empty and between 1 and 500 characters after trimming, THE Todo_List SHALL update the Task with the new description.
7. WHEN the User cancels an edit operation, THE Todo_List SHALL discard the changes and restore the original description for that Task.
8. IF the User attempts to submit a Task with an empty or whitespace-only description, THEN THE Todo_List SHALL reject the input and display a validation message.
9. WHEN the User performs an add, edit, complete-toggle, or delete operation, THE Dashboard SHALL persist the full Task list to Local_Storage.
10. WHEN the Dashboard is loaded, THE Todo_List SHALL restore all Tasks from Local_Storage, preserving their descriptions and completion states.

---

### Requirement 6: Prevent Duplicate Tasks

**User Story:** As a User, I want the system to prevent me from adding a task I already have on my list, so that I avoid redundant entries.

#### Acceptance Criteria

1. WHEN the User submits a new Task, THE Todo_List SHALL compare the trimmed, case-insensitive description against all existing incomplete Tasks.
2. IF the new Task's description matches an existing incomplete Task, THEN THE Todo_List SHALL reject the submission, retain the submitted value in the input field, and display a message identifying the conflicting Task description.
3. WHEN the User saves an edited Task description, THE Todo_List SHALL apply the same duplicate check against all other incomplete Tasks, excluding the Task currently being edited.
4. IF an edited Task description matches another incomplete Task, THEN THE Todo_List SHALL reject the edit, retain the edited value in the input field, and display a message identifying the conflicting Task description.

---

### Requirement 7: Sort Tasks

**User Story:** As a User, I want to sort my task list, so that I can view tasks in the order most useful to me.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a sort control offering at minimum the following sort options: "Date Added (Newest First)", "Date Added (Oldest First)", and "Alphabetical (A–Z)" where the alphabetical sort is case-insensitive.
2. WHEN the User selects a sort option, THE Todo_List SHALL reorder the currently displayed Task list according to that option within 200 milliseconds.
3. WHEN the Dashboard is loaded, IF a persisted sort preference exists in Local_Storage, THEN THE Todo_List SHALL apply the saved sort order on initialisation; otherwise, THE Todo_List SHALL default to "Date Added (Newest First)".
4. WHEN the User changes the sort option, THE Dashboard SHALL persist the new preference to Local_Storage.

---

### Requirement 8: Quick Links

**User Story:** As a User, I want to store and access my favourite website shortcuts directly from the Dashboard, so that I can navigate quickly without bookmarks.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide input controls for entering a Link label of 1–30 characters and a URL that begins with "http://" or "https://".
2. WHEN the User submits a new Link with a non-empty label and a valid URL, THE Quick_Links SHALL add a clickable button for that Link.
3. WHEN the User activates a Link button, THE Dashboard SHALL open the associated URL in a new browser tab.
4. WHEN the User activates the delete control on a Link, THE Quick_Links SHALL remove that Link permanently.
5. IF the User submits a Link with an empty label, a label exceeding 30 characters, or a URL that does not begin with "http://" or "https://", THEN THE Quick_Links SHALL reject the input, retain the submitted values in their respective fields, and display a validation message identifying the invalid field.
6. WHEN the User adds or deletes a Link, THE Dashboard SHALL persist the full Link list to Local_Storage.
7. WHEN the Dashboard is loaded, THE Quick_Links SHALL restore all Links from Local_Storage.
8. IF the Dashboard is loaded and Local_Storage is unavailable, THEN THE Quick_Links SHALL display an empty list and SHALL NOT display an error to the User.

---

### Requirement 9: Light / Dark Mode

**User Story:** As a User, I want to switch between a light and a dark colour scheme, so that I can use the Dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control that switches the Theme between Light and Dark.
2. WHEN the User activates the theme toggle, THE Dashboard SHALL apply the selected Theme to every visible element of the Dashboard within 200 milliseconds, without a page reload.
3. WHEN the User activates the theme toggle, THE Dashboard SHALL persist the selected Theme to Local_Storage; IF the write to Local_Storage fails, THE Dashboard SHALL retain the selected Theme for the current session only and SHALL NOT display an error to the User.
4. WHEN the Dashboard is loaded and a persisted Theme exists in Local_Storage, THE Dashboard SHALL apply the saved Theme on initialisation.
5. IF no persisted Theme exists in Local_Storage, THEN THE Dashboard SHALL apply the Light Theme as the default.
6. IF the Dashboard is loaded and Local_Storage is unavailable, THEN THE Dashboard SHALL apply the Light Theme as the default and SHALL NOT display an error to the User.

---

## Non-Functional Requirements

### NFR-1: Simplicity

THE Dashboard SHALL be operable without any installation, build step, or account registration — opening `index.html` directly in a browser SHALL be sufficient to run the application.

### NFR-2: Performance

WHEN any UI interaction occurs (adding a task, toggling theme, updating the timer), THE Dashboard SHALL reflect the change in the UI within 100 milliseconds.

### NFR-3: Visual Design

THE Dashboard SHALL maintain a clear visual hierarchy with readable typography, sufficient colour contrast, and consistent spacing across all widgets.

### NFR-4: Code Organisation

THE Dashboard SHALL include exactly one CSS file located at `css/` and exactly one JavaScript file located at `js/`, with all logic contained in those files.

### NFR-5: Browser Compatibility

THE Dashboard SHALL function correctly in the current stable releases of Chrome, Firefox, Edge, and Safari without requiring any browser extensions or polyfills beyond what the browser natively supports.

# ExamOS — Personal study companion

ExamOS is designed around four everyday areas: Overview, Calendar, Study log, and Settings.

## Overview and focus timer
- Select a subject and topic, choose a focus target, and start.
- Pause and resume when needed.
- The timer stores its start/pause timestamps, so it can recover after the phone locks or the page reloads.
- Press **Finish & save** to record actual focused time. The target is a reminder, not the time automatically credited.
- When the target is reached, the timer notifies you and keeps counting until you finish, so actual time is not under-recorded.

## Calendar
- English (AD) is the primary date; Nepali Bikram Sambat (BS) appears below it.
- Add personal events, exam reminders, and study plans to any date.
- Calendar events are stored locally.

The BS/AD conversion uses the open-source `nepdate-core` package from its browser ESM build. Internet access is needed for the first load of the conversion module; the rest of the app remains local-first.

## Study log
- Timer sessions are added automatically.
- Filter by today, this week, this month, or all time.
- Manually logged sessions from the older version remain in the history.

## Settings
- Export/import JSON backups.
- Choose light, dark, or system appearance.
- Set a default focus duration.
- Phone-to-PC cloud sync is not enabled. It needs a private database and account authentication; the app does not pretend otherwise.

## Other study data
The Subjects and Reading list pages remain available from Settings. The immediate plan stays at eight subjects / 24 credits, with Irrigation Engineering and Sanitary Engineering deferred. Only add chapter names from the confirmed old-curriculum syllabus.

## Run
Open `index.html` for a quick preview. For reliable module loading, service-worker support, and phone installation, serve the folder over localhost or HTTPS. Data is stored in this browser on this device; export a backup before clearing browser data.
